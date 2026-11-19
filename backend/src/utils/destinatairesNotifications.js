'use strict';

/**
 * Utilitaire de résolution des destinataires de notifications SSE.
 *
 * Fournit une fonction pour trouver les utilisateurs d'un rôle métier donné
 * rattachés à une direction donnée. Cette résolution repose sur la relation
 * explicite utilisateur → direction (champ `direction` ajouté au schéma
 * users-permissions), avec un repli sur le champ `department` (chaîne) pour
 * compatibilité avec les utilisateurs existants non encore migrés.
 */
function normaliser(valeur) {
  return String(valeur || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Trouve les utilisateurs d'un rôle donné rattachés à une direction donnée.
 *
 * La résolution repose d'abord sur la relation explicite utilisateur →
 * direction (champ `direction` du schéma users-permissions).
 * En cas d'absence de résultat, un repli est effectué sur le champ `department`
 * (chaîne de forme « Direction - Service » ou « Direction ») pour ne pas
 * bloquer les notifications sur des utilisateurs non encore migrés.
 *
 * @param {object} app - instance Strapi
 * @param {string} roleCode - code du rôle (ex: 'depositaire', 'magasinier')
 * @param {string|number} directionId - documentId de la direction cible
 * @returns {Promise<Array<{id, email, username}>>} liste des utilisateurs cibles
 */
async function findUtilisateursParRoleEtDirection(app, roleCode, directionId) {
  if (!directionId) {
    app.log.warn(
      `[destinatairesNotifications] Aucun documentId de direction fourni pour le rôle "${roleCode}" : aucune notification ne sera envoyée.`
    );
    return [];
  }

  // 1. Résoudre le numeric id de la direction à partir de son documentId
  let directionIdNumeric;
  try {
    const direction = await app.documents('api::direction.direction').findOne({
      documentId: directionId,
      fields: ['id'],
    });
    if (!direction) {
      app.log.warn(
        `[destinatairesNotifications] Direction "${directionId}" introuvable : aucun destinataire pour le rôle "${roleCode}".`
      );
      return [];
    }
    directionIdNumeric = direction.id;
  } catch (e) {
    app.log.warn(
      `[destinatairesNotifications] Échec de la lecture de la direction "${directionId}": ${e.message}`
    );
    return [];
  }

  // 2. La relation utilisateur → direction est stockée via la table de liaison
  //    up_users_direction_lnk (pas de colonne direction_document_id sur up_users).
  let userIds = [];
  try {
    userIds = await app.db.connection('up_users_direction_lnk')
      .where({ direction_id: directionIdNumeric })
      .pluck('user_id');
  } catch (e) {
    app.log.warn(
      `[destinatairesNotifications] Échec de la requête sur up_users_direction_lnk pour direction="${directionId}": ${e.message}`
    );
  }

  if (!userIds || userIds.length === 0) {
    app.log.debug(
      `[destinatairesNotifications] Aucun utilisateur rattaché à la direction "${directionId}" via la table de liaison ; tentative de repli.`
    );
  }

  // 3. Récupérer les utilisateurs avec leur rôle
  let users = [];
  if (userIds && userIds.length > 0) {
    try {
      users = await app.documents('plugin::users-permissions.user').findMany({
        where: { id: { $in: userIds } },
        populate: ['role'],
      });
    } catch (e) {
      app.log.warn(
        `[destinatairesNotifications] Échec de la requête utilisateurs rôle="${roleCode}": ${e.message}`
      );
    }
  }

  const correspondants = [];
  const utilisateursSansRole = [];

  for (const u of users) {
    if (!u || !u.role) {
      utilisateursSansRole.push(u ? u.id : 'inconnu');
      continue;
    }
    const code = (u.role.code || u.role.type || '').toString().toLowerCase();
    if (code === roleCode.toString().toLowerCase()) {
      correspondants.push(u);
    }
  }

  if (utilisateursSansRole.length > 0) {
    app.log.warn(
      `[destinatairesNotifications] ${utilisateursSansRole.length} utilisateur(s) de la direction "${directionId}" sans rôle peuplé (ignorés pour le rôle "${roleCode}").`
    );
  }

  if (correspondants.length > 0) {
    app.log.debug(
      `[destinatairesNotifications] ${correspondants.length} utilisateur(s) trouvé(s) pour le rôle "${roleCode}" dans la direction "${directionId}".`
    );
    return correspondants.map((u) => ({
      id: u.id,
      email: u.email,
      username: u.username,
    }));
  }

  // 4. Repli : correspondance sur le champ `department` (utilisateurs non migrés)
  // On récupère le nom/abréviation de la direction cible pour matcher le department.
  let directionNom = '';
  let directionAbrev = '';
  try {
    const direction = await app.documents('api::direction.direction').findOne({
      documentId: directionId,
      fields: ['nom_direction', 'abreviation'],
    });
    if (direction) {
      directionNom = direction.nom_direction || '';
      directionAbrev = direction.abreviation || '';
    }
  } catch (e) {
    app.log.warn(
      `[destinatairesNotifications] Impossible de lire la direction "${directionId}" pour le repli department: ${e.message}`
    );
  }

  if (!directionNom && !directionAbrev) {
    app.log.debug(
      `[destinatairesNotifications] Repli department impossible : direction "${directionId}" introuvable ou sans nom/abréviation.`
    );
    return [];
  }

  const nomNorm = normaliser(directionNom);
  const abrevNorm = normaliser(directionAbrev);

  // Même pattern que la résolution principale : on peuple le rôle et on filtre en JS.
  try {
    users = await app.documents('plugin::users-permissions.user').findMany({
      populate: ['role'],
      limit: -1,
    });
  } catch (e) {
    app.log.warn(
      `[destinatairesNotifications] Échec de la requête documents pour le repli direction="${directionId}" : ${e.message}`
    );
    try {
      users = await app.db.query('plugin::users-permissions.user').findMany({
        populate: ['role'],
      });
    } catch (fallbackError) {
      app.log.warn(
        `[destinatairesNotifications] Échec du repli utilisateurs rôle="${roleCode}" : ${fallbackError.message}`
      );
      return [];
    }
  }

  if (!users || users.length === 0) {
    return [];
  }

  const correspondantsDepartment = [];
  for (const u of users) {
    if (!u || !u.role) continue;
    const code = (u.role.code || u.role.type || '').toString().toLowerCase();
    if (code !== roleCode.toString().toLowerCase()) continue;

    const directionLiee =
      u.direction && typeof u.direction === 'object'
        ? String(u.direction.documentId || u.direction.id || '')
        : String(u.direction || '');
    if (directionLiee && directionLiee === String(directionId)) {
      correspondantsDepartment.push(u);
      continue;
    }

    // Le département a la forme « <DIRECTION> - <SERVICE> » ou juste « <DIRECTION> ».
    const dept = typeof u.department === 'string' ? u.department.trim() : '';
    if (!dept) continue;
    const sep = dept.indexOf(' - ');
    const gauche = sep >= 0 ? dept.slice(0, sep).trim() : dept;
    const gaucheNorm = normaliser(gauche);

    if (gaucheNorm === nomNorm || gaucheNorm === abrevNorm) {
      correspondantsDepartment.push(u);
    }
  }

  if (correspondantsDepartment.length > 0) {
    app.log.debug(
      `[destinatairesNotifications] Repli department : ${correspondantsDepartment.length} ${roleCode}(s) trouvé(s) pour la direction "${directionId}" (nom="${directionNom}", abrév="${directionAbrev}").`
    );
    return correspondantsDepartment.map((u) => ({
      id: u.id,
      email: u.email,
      username: u.username,
    }));
  }

  app.log.debug(
    `[destinatairesNotifications] Aucun utilisateur avec le rôle "${roleCode}" trouvé dans la direction "${directionId}" (ni par relation direction, ni par repli department).`
  );
  return [];
}

/**
 * Trouve tous les utilisateurs rattachés à une direction, quel que soit leur
 * rôle. Utilisé pour notifier la direction destinataire d'un transfert validé.
 *
 * @param {object} app - instance Strapi
 * @param {string|number} directionId - documentId de la direction cible
 * @returns {Promise<Array<{id, email, username, roleCode}>>}
 */
async function findUtilisateursParDirection(app, directionId) {
  if (!directionId) {
    app.log.warn(
      '[destinatairesNotifications] Aucun documentId de direction fourni : aucun destinataire trouvé.'
    );
    return [];
  }

  let direction;
  try {
    direction = await app.documents('api::direction.direction').findOne({
      documentId: directionId,
      fields: ['id', 'nom_direction', 'abreviation'],
    });
  } catch (e) {
    app.log.warn(
      `[destinatairesNotifications] Échec de la lecture de la direction "${directionId}" : ${e.message}`
    );
    return [];
  }
  if (!direction) {
    app.log.warn(
      `[destinatairesNotifications] Direction "${directionId}" introuvable : aucun destinataire trouvé.`
    );
    return [];
  }

  let userIds = [];
  try {
    userIds = await app.db.connection('up_users_direction_lnk')
      .where({ direction_id: direction.id })
      .pluck('user_id');
  } catch (e) {
    app.log.warn(
      `[destinatairesNotifications] Échec de la lecture des utilisateurs de la direction "${directionId}" : ${e.message}`
    );
  }

  let users;
  try {
    users = await app.documents('plugin::users-permissions.user').findMany({
      populate: ['role'],
      limit: -1,
    });
  } catch (e) {
    app.log.warn(
      `[destinatairesNotifications] Échec de la lecture des utilisateurs pour la direction "${directionId}" : ${e.message}`
    );
    return [];
  }

  const idsLies = new Set((userIds || []).map(Number));
  const nomsDirection = new Set(
    [direction.nom_direction, direction.abreviation]
      .map(normaliser)
      .filter(Boolean)
  );
  return (users || [])
    .filter((user) => {
      if (!user || !user.id) return false;
      if (idsLies.has(Number(user.id))) return true;
      const directionLiee =
        user.direction && typeof user.direction === 'object'
          ? String(user.direction.documentId || user.direction.id || '')
          : String(user.direction || '');
      if (directionLiee && directionLiee === String(directionId)) return true;
      const department = typeof user.department === 'string' ? user.department.trim() : '';
      const directionDepartment = department.split(' - ')[0].trim();
      return nomsDirection.has(normaliser(directionDepartment));
    })
    .map((user) => ({
      id: user.id,
      email: user.email,
      username: user.username,
      roleCode: user.role
        ? (user.role.code || user.role.type || '').toString().toLowerCase()
        : '',
    }));
}

module.exports = {
  findUtilisateursParRoleEtDirection,
  findUtilisateursParDirection,
};
