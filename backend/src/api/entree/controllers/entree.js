'use strict';

/**
 * entree controller
 *
 * Endpoints custom (au-delà du CRUD core) :
 *   POST /api/entrees/create-complete    création complète (entête + lignes)
 *   POST /api/entrees/:documentId/sign   signature contrôlée par rôle
 *   POST /api/entrees/:documentId/reject rejet par un habilité
 *
 * Règle métier stricte : une entrée n'est « validee » QUE si les 3
 * signatures obligatoires sont présentes (Dépositaire, Chef de service 1,
 * Chef de service 2). Un profil « demandeur » ne peut jamais signer ni
 * valider : le contrôle est effectué ICI, côté serveur (roleGuard.js).
 * Une signature enregistrée n'est jamais modifiable (double signature
 * refusée avec 409).
 *
 * Lecture (`GET /entrees`, `GET /entrees/:id`) : les handlers core sont
 * surchargés pour n'appliquer qu'au profil « demandeur » un filtrage
 * de PÉRIMÈTRE — il ne voit que les entrées rattachées à sa direction.
 * La direction est résolue depuis le département du compte connecté et la
 * restriction serveur ne peut pas être contournée par les filtres client.
 */

const { createCoreController } = require('@strapi/strapi').factories;
const {
  guardedCoreController,
  getRoleCode,
  DEMANDEUR_ROLE,
  ADMIN_ROLE,
} = require('../../../utils/roleGuard');
const { getDirectionIdsDuUtilisateur } = require('../../../utils/directionUtilisateur');
const { journaliser } = require('../../../utils/audit');

const ENTREE_UID = 'api::entree.entree';
const LIGNE_UID = 'api::entree-ligne.entree-ligne';
const MATERIEL_UID = 'api::material.material';
const MOUVEMENT_UID = 'api::mouvement.mouvement';
const FOURNISSEUR_UID = 'api::fournisseur.fournisseur';
const USER_UID = 'plugin::users-permissions.user';

/**
 * Récupère le documentId valide de l'utilisateur connecté depuis la base
 * users-permissions. L'objet `ctx.state.user` provient du JWT et son
 * `documentId` n'est pas toujours fiable (peut être absent ou provenir
 * d'une autre collection). On interroge donc la base par l'ID numérique
 * (toujours présent dans le JWT) pour obtenir le documentId canonique.
 */
async function getUserDocumentId(strapi, userId) {
  if (!userId) return null;
  try {
    const user = await strapi.db.query(USER_UID).findOne({
      where: { id: userId },
    });
    return user?.documentId ?? null;
  } catch (e) {
    strapi.log.warn(`[entree] Impossible de résoudre le documentId utilisateur #${userId} : ${e.message}`);
    return null;
  }
}

const SIGNATURE_ROLES = {
  // Décision 4 — ordre définitif : magasinier (chef_service_1) → logistique
  // (chef_service_2) → dépositaire (depositaire). La 3ᵉ signature déclenche
  // la validation finale + l'impact stock unique (mécanisme existant,
  // inchangé : nbSignatures === 3).
  depositaire: { flag: 'depositaire_signed', dateField: 'date_signature_depositaire', signerField: 'signataire_depositaire', affectationField: 'affectation_depositaire', order: 3 },
  chef_service_1: { flag: 'chef_service_1_signed', dateField: 'date_signature_chef_service_1', signerField: 'signataire_chef_service_1', affectationField: 'affectation_chef_service_1', order: 1 },
  chef_service_2: { flag: 'chef_service_2_signed', dateField: 'date_signature_chef_service_2', signerField: 'signataire_chef_service_2', affectationField: 'affectation_chef_service_2', order: 2 },
};

function forbid(ctx, message, status = 403) {
  ctx.status = status;
  const noms = { 403: 'ForbiddenError', 404: 'NotFoundError', 409: 'ConflictError' };
  ctx.body = {
    error: {
      status,
      name: noms[status] || 'ForbiddenError',
      message,
    },
  };
  return ctx.body;
}

function badRequest(ctx, message) {
  ctx.status = 400;
  ctx.body = {
    error: { status: 400, name: 'ValidationError', message },
  };
  return ctx.body;
}

function erreurInterne(ctx, message) {
  ctx.status = 500;
  ctx.body = {
    error: { status: 500, name: 'ApplicationError', message },
  };
  return ctx.body;
}

/** Token unique pour le QR Code de l'entrée (jamais de données sensibles dedans) */
function genererQrToken() {
  return `ENT-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`.toUpperCase();
}

/** Clé de comparaison d'un nom de fournisseur : insensible à la casse et aux
 *  espaces superflus (décision 2). */
function cleFournisseur(nom) {
  return String(nom || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

/** La requête courante provient-elle d'un profil « demandeur » (et non
 *  anonyme, ni d'un rôle habilité) ? */
async function isDemandeurSession(strapi, ctx) {
  const user = ctx.state && ctx.state.user;
  if (!user || !user.id) return false;
  return (await getRoleCode(strapi, user.id)) === DEMANDEUR_ROLE;
}

/** documentId des entrées rattachées à la direction de l'utilisateur.
 * La direction provient du département du profil et la restriction est
 * appliquée côté serveur, indépendamment des filtres fournis par le client. */
async function documentIdsDeDirection(strapi, user) {
  const directionIds = await getDirectionIdsDuUtilisateur(strapi, user);
  if (directionIds.length === 0) return [];

  const lignes = await strapi.documents(ENTREE_UID).findMany({
    filters: { direction: { documentId: { $in: directionIds } } },
    fields: ['documentId'],
    limit: -1,
  });
  return (lignes || []).map((l) => l.documentId);
}

/** Ajoute la contrainte de périmètre à la requête, combinée (ET) au
 *  `filters` éventuellement fourni par le client : un filtre client ne peut
 *  qu'en réduire le résultat, jamais l'éluder. La liste vide est acceptée par
 *  le moteur de requête (`$in: []` -> aucun résultat).
 *
 *  ⚠️ On MUTE `ctx.query` (et non `ctx.query = …`) : `query` est un getter
 *  Koa en lecture seule — une affectation lèverait une TypeError en mode
 *  strict. Le getter met en cache l'objet parsé, la mutation est donc vue par
 *  le handler core (même mécanisme que `demande.find`). */
function withEntreeScopeFilter(ctx, documentIds) {
  const ids = documentIds || [];
  const appropriation = ids.length
    ? { documentId: { $in: ids } }
    : { documentId: { $null: true } };
  const existant = ctx.query.filters;
  ctx.query.filters = existant
    ? { $and: [existant, appropriation] }
    : appropriation;
}

/** Force la population des relations nécessaires au mini-journal (demandeur,
 *  direction, service, fournisseur, lignes avec leur matériel et catégorie)
 *  pour que les colonnes DIRECTION, MATÉRIEL, NOMENCLATURE et DEMANDEUR
 *  affichent les valeurs issues de la base, indépendamment des paramètres
 *  envoyés par le client (notamment pour l'administrateur qui ne passait pas
 *  par withEntreeLignesPopulate). */
function withEntreeDemandeurPopulate(ctx) {
  const requested = ctx.query.populate;
  const populate =
    requested && typeof requested === 'object' && !Array.isArray(requested)
      ? requested
      : {};
  const lignesDemandees =
    populate.lignes && typeof populate.lignes === 'object' && !Array.isArray(populate.lignes)
      ? populate.lignes
      : {};
  const relationsLignes =
    lignesDemandees.populate &&
    typeof lignesDemandees.populate === 'object' &&
    !Array.isArray(lignesDemandees.populate)
      ? lignesDemandees.populate
      : {};
  ctx.query.populate = {
    ...populate,
    demandeur: populate.demandeur || true,
    direction: populate.direction || true,
    service: populate.service || true,
    fournisseur: populate.fournisseur || true,
    lignes: {
      ...lignesDemandees,
      populate: {
        ...relationsLignes,
        materiel: relationsLignes.materiel || { populate: ['categorie'] },
        photos: relationsLignes.photos || true,
      },
    },
  };
}

/** Les demandeurs consultent le détail de chaque matériel reçu dans le mini-journal. */
function withEntreeLignesPopulate(ctx) {
  const requested = ctx.query.populate;
  const populate =
    requested && typeof requested === 'object' && !Array.isArray(requested)
      ? requested
      : {};
  const lignes = populate.lignes;
  const lignesPopulate =
    lignes && typeof lignes === 'object' && !Array.isArray(lignes)
      ? lignes.populate
      : null;
  const relations =
    lignesPopulate &&
    typeof lignesPopulate === 'object' &&
    !Array.isArray(lignesPopulate)
      ? lignesPopulate
      : {};

  ctx.query.populate = {
    ...populate,
    lignes: {
      ...(lignes && typeof lignes === 'object' && !Array.isArray(lignes)
        ? lignes
        : {}),
      populate: {
        ...relations,
        materiel: relations.materiel || true,
      },
    },
  };
}

/** Handler CORE correspondant, appelé depuis une surcharge : le prototype du
 *  contrôleur fusionné est le contrôleur core (cf. createCoreController). */
function baseHandler(ctrl, nom, ctx) {
  const base = Object.getPrototypeOf(ctrl);
  const handler = base && base[nom];
  if (typeof handler !== 'function') {
    throw new Error(`Handler core « ${nom} » introuvable sur ${ENTREE_UID}.`);
  }
  return handler.call(ctrl, ctx);
}

/**
 * Décision 2 — find-or-create silencieux du fournisseur à partir du nom saisi
 * en texte libre à l'écran (flux « Arrivée matériel »). Aucun écran de gestion
 * fournisseurs : on crée un enregistrement minimal (nom uniquement) si aucun
 * existant ne correspond.
 */
async function findOrCreateFournisseur(strapi, nom) {
  const nomPropre = String(nom || '').trim().replace(/\s+/g, ' ');
  if (!nomPropre) return null;

  // Recherche directe (insensible à la casse)…
  try {
    const directs = await strapi.documents(FOURNISSEUR_UID).findMany({
      filters: { nom: { $eqi: nomPropre } },
      limit: 1,
    });
    if (directs && directs.length > 0) return directs[0];
  } catch (e) {
    // On tente la comparaison normalisée ci-dessous.
  }

  // …puis comparaison normalisée (espaces superflus / casse mélangée).
  try {
    const tous = await strapi.documents(FOURNISSEUR_UID).findMany({ limit: -1 });
    const cle = cleFournisseur(nomPropre);
    const existant = (tous || []).find((f) => cleFournisseur(f.nom) === cle);
    if (existant) return existant;
  } catch (e) {
    // Création ci-dessous.
  }

  try {
    return await strapi.documents(FOURNISSEUR_UID).create({ data: { nom: nomPropre } });
  } catch (e) {
    // Course concurrente (deux créations simultanées) : retenter la lecture.
    try {
      const directs = await strapi.documents(FOURNISSEUR_UID).findMany({
        filters: { nom: { $eqi: nomPropre } },
        limit: 1,
      });
      return directs && directs.length > 0 ? directs[0] : null;
    } catch (e2) {
      return null;
    }
  }
}

/**
 * Complète la direction / le service de l'entrée depuis le PROFIL CONNECTÉ
 * quand le client ne les envoie pas (flux « Arrivée matériel », qui ne saisit
 * que le bon de livraison).
 *
 *  - direction : relation `direction` du compte utilisateur ;
 *  - service   : partie « Service » de `department` (« Direction - Service »),
 *                rapprochée d'un service EXISTANT en base (jamais inventé) ;
 *  - direction (dernier recours) : direction DU SERVICE retenu — le service
 *                est déjà rattaché à une direction en base, ce lien évite
 *                qu'une entrée reste sans direction (« — » dans le journal).
 *
 * Les valeurs fournies explicitement par le client restent prioritaires.
 */
async function resolveStructureEntree(strapi, userId, directionDemandee, serviceDemande) {
  let directionId = directionDemandee || null;
  let serviceId = serviceDemande || null;
  if ((directionId && serviceId) || !userId) return { directionId, serviceId };

  try {
    const profil = await strapi.db.query(USER_UID).findOne({
      where: { id: userId },
      populate: { direction: true },
    });
    if (!directionId) directionId = profil?.direction?.documentId || null;
    if (!serviceId) {
      const nomService = String(profil?.department || '')
        .split(' - ')
        .slice(1)
        .join(' - ')
        .trim();
      if (nomService) {
        const services = await strapi.documents('api::service.service').findMany({
          filters: { nom_service: { $eqi: nomService } },
          limit: 1,
        });
        serviceId = services?.[0]?.documentId || null;
      }
    }
    // Direction déduite du SERVICE : le rattachement service → direction est
    // déjà enregistré en base, on ne l'invente pas.
    if (!directionId && serviceId) {
      const service = await strapi.db.query('api::service.service').findOne({
        where: { documentId: serviceId },
        populate: ['direction'],
      });
      directionId = service?.direction?.documentId || null;
    }
  } catch (e) {
    strapi.log.warn(`[entree] Direction/service non dérivés du profil : ${e.message}`);
  }
  return { directionId, serviceId };
}

/**
 * Rôle autorisé pour signer `roleKey`. Correspondance entre les rôles
 * Strapi et les signataires réglementaires :
 *   depositaire   -> DEPOSITAIRE (et admin)
 *   chef_service_1 -> MAGASINIER (et admin)
 *   chef_service_2 -> LOGISTIQUE (et admin)
 */
const ROLE_FOR_SIGNATURE = {
  depositaire: ['depositaire'],
  chef_service_1: ['magasinier'],
  chef_service_2: ['logistique'],
};

async function loadEntree(strapi, documentId) {
  // `lignes` est peuplée en profondeur : les photos (champ media `photos` de
  // entree-ligne) et le matériel des lignes. Sans ce `populate` imbriqué, les
  // pièces jointes par le magasinier ne seraient jamais renvoyées (Strapi 5
  // ne peuple que le premier niveau avec la forme tableau) — le PV et le
  // détail d'une entrée traitée afficheraient alors des photos vides après un
  // simple rechargement de page.
  return strapi.documents(ENTREE_UID).findOne({
    documentId,
    populate: {
      lignes: { populate: ['photos', 'materiel'] },
      fournisseur: true,
      direction: true,
      service: true,
      mouvements: true,
    },
  });
}

async function findMaterielByDesignation(strapi, designation) {
  if (!designation) return null;
  try {
    const rows = await strapi.documents(MATERIEL_UID).findMany({
      filters: { designation: { $eqi: designation } },
      limit: 1,
    });
    return rows && rows.length > 0 ? rows[0] : null;
  } catch (e) {
    return null;
  }
}

/** Impacte le stock une seule fois : garde-fou `stock_impacte`. */
async function appliquerImpactStock(strapi, entree, utilisateur) {
  if (entree.stock_impacte === true) return; // déjà appliqué -> jamais deux fois

  const lignes = entree.lignes || [];
  for (const ligne of lignes) {
    let materiel = ligne.materiel;
    if (!materiel) {
      materiel = await findMaterielByDesignation(strapi, ligne.designation);
    }
    if (!materiel) continue;

    const nouvelleQuantite = (Number(materiel.quantite_stock) || 0) + (Number(ligne.quantite) || 0);
    await strapi.documents(MATERIEL_UID).update({
      documentId: materiel.documentId,
      data: { quantite_stock: nouvelleQuantite },
    });
  }

  await strapi.documents(ENTREE_UID).update({
    documentId: entree.documentId,
    data: { stock_impacte: true },
  });
}

/** Trace l'action dans la table `mouvements` (historique non modifiable). */
async function tracerMouvement(strapi, entree, action, statut, observations, utilisateur = '') {
  try {
    await strapi.documents(MOUVEMENT_UID).create({
      data: {
        reference: entree.reference,
        type: 'entree',
        date_mouvement: new Date().toISOString().slice(0, 10),
        utilisateur,
        action,
        materiel: (entree.lignes || [])
          .map((l) => l.designation)
          .filter(Boolean)
          .join(', ') || '—',
        quantite: (entree.lignes || []).reduce((sum, l) => sum + (Number(l.quantite) || 0), 0),
        statut,
        entree: entree.documentId,
        observations,
      },
    });
  } catch (e) {
    strapi.log.warn(`[entree] Historique non tracé : ${e.message}`);
  }
}

module.exports = guardedCoreController(createCoreController, ENTREE_UID, {
  /**
   * GET /api/entrees
   *
   * Surcharge du handler core : le Demandeur est autorisé à lire les entrées
   * de sa direction afin de suivre les réceptions du parcours « Arrivée matériel ».
   * La restriction est appliquée dans la requête, avant pagination : un
   * `filters[...]` envoyé par le client ne peut ni l'éluder ni l'orienter
   * vers une entrée étrangère — il ne peut qu'en réduire le résultat.
   * Les rôles habilités ne sont pas filtrés (ils voient toutes les entrées).
   */
  async find(ctx) {
    // Population du demandeur pour TOUS les rôles (dont l'admin) : la colonne
    // « Demandeur » du mini-journal lit la relation utilisateur de la base.
    withEntreeDemandeurPopulate(ctx);
    if (await isDemandeurSession(strapi, ctx)) {
      const entreesDeDirection = await documentIdsDeDirection(strapi, ctx.state.user);
      withEntreeScopeFilter(ctx, entreesDeDirection);
      withEntreeLignesPopulate(ctx);
    }
    return baseHandler(this, 'find', ctx);
  },

  /**
   * GET /api/entrees/:id
   * Même règle que `find`, appliquée à l'entrée visée. Le handler core
   * `findOne` résout l'entrée par son documentId en ignorant les filtres de
   * la requête : l'appartenance à la direction est donc contrôlée explicitement.
   * Réponse 404 pour ne pas distinguer une entrée absente d'une entrée externe.
   */
  async findOne(ctx) {
    // Population du demandeur pour TOUS les rôles (dont l'admin).
    withEntreeDemandeurPopulate(ctx);
    if (await isDemandeurSession(strapi, ctx)) {
      const documentId = ctx.params.id || ctx.params.documentId;
      const entreesDeDirection = await documentIdsDeDirection(strapi, ctx.state.user);
      if (!documentId || !entreesDeDirection.includes(documentId)) {
        return forbid(ctx, 'Entrée introuvable.', 404);
      }
    }
    return baseHandler(this, 'findOne', ctx);
  },

  /**
   * POST /api/entrees/create-complete
   * Création complète : entête administrative + lignes matériels.
   */
  async createComplete(ctx) {
    const app = strapi;
    const user = ctx.state && ctx.state.user;
    // L'administrateur est en consultation seule : il ne crée aucune entrée.
    if (user && user.id) {
      const code = (await getRoleCode(app, user.id)).toLowerCase();
      if (code === ADMIN_ROLE) {
        return forbid(
          ctx,
          "Le compte administrateur est en consultation seule : il ne peut pas créer d'entrée."
        );
      }
    }
    const body = (ctx.request.body && ctx.request.body.data) || ctx.request.body || {};

    // --- Validation des champs obligatoires -------------------------------
    // `brouillon: true` : enregistrement partiel autorisé (validation assouplie)
    const estBrouillon = body.brouillon === true;
    // Décision 1 — le flux « Arrivée matériel » (MaterialEntry) crée l'entrée
    // SANS affectations pré-remplies : affectation_depositaire est dérivée de
    // la session, chef_service_1/chef_service_2 sont posés par la première
    // signature de chaque rôle. Le circuit historique (EntriesPage/NewEntry)
    // continue d'exiger les 3 affectations : il les envoie explicitement et
    // n'envoie pas le drapeau ci-dessous (non-régression).
    const affectationsExigees = body.exigerAffectations !== false;
    if (!estBrouillon) {
      if (!body.fournisseur && !body.fournisseur_id) {
        return badRequest(ctx, 'Fournisseur obligatoire.');
      }
      if (!body.date_entree) {
        return badRequest(ctx, "Date d'entrée obligatoire.");
      }
      if (affectationsExigees) {
        if (!body.affectation_depositaire) {
          return badRequest(ctx, 'Veuillez sélectionner le dépositaire.');
        }
        if (!body.affectation_chef_service_1) {
          return badRequest(ctx, 'Veuillez sélectionner le Chef de service 1.');
        }
        if (!body.affectation_chef_service_2) {
          return badRequest(ctx, 'Veuillez sélectionner le Chef de service 2.');
        }
      }
    }
    const lignes = Array.isArray(body.lignes) ? body.lignes : [];
    if (!estBrouillon && lignes.length === 0) {
      return badRequest(ctx, 'Au moins un matériel est requis.');
    }
    for (const ligne of lignes) {
      const quantite = Number(ligne.quantite);
      if (!Number.isFinite(quantite) || quantite <= 0) {
        return badRequest(ctx, 'Quantité invalide : elle doit être supérieure à 0.');
      }
      const prix = Number(ligne.valeur_unitaire);
      if (!Number.isFinite(prix) || prix <= 0) {
        return badRequest(ctx, 'Prix unitaire invalide : il doit être strictement positif.');
      }
      // Cohérence : montant recalculé serveur (jamais pris du client)
      ligne.montant = Math.round(quantite * prix * 100) / 100;
    }

    // --- Génération automatique de la référence ENT-AAAA-NNN --------------
    let reference = body.reference;
    if (!reference) {
      const annee = new Date(body.date_entree).getFullYear();
      const prefixe = `ENT-${annee}-`;
      const existantes = await app.documents(ENTREE_UID).findMany({
        filters: { reference: { $startsWith: prefixe } },
        limit: -1,
      });
      const numeros = (existantes || [])
        .map((row) => Number((row.reference || '').slice(prefixe.length)))
        .filter((n) => Number.isFinite(n));
      const suivant = (numeros.length ? Math.max(...numeros) : 0) + 1;
      reference = `${prefixe}${String(suivant).padStart(3, '0')}`;
    }

    // --- Décision 2 : fournisseur texte libre -> relation ------------------
    // find-or-create silencieux quand seul un nom est fourni (sans id).
    let fournisseurId = body.fournisseur_id || null;
    if (!fournisseurId && typeof body.fournisseur === 'string' && body.fournisseur.trim()) {
      const fournisseur = await findOrCreateFournisseur(app, body.fournisseur);
      fournisseurId = fournisseur ? fournisseur.documentId : null;
    }

    // --- Direction / service : reprise du profil connecté si absents --------
    const { directionId, serviceId } = await resolveStructureEntree(
      app,
      ctx.state && ctx.state.user && ctx.state.user.id,
      body.direction_id,
      body.service_id
    );

    // --- Création de l'entrée ---------------------------------------------
    let entree;
    try {
      // Résoudre le documentId canonique de l'utilisateur connecté
      const user = ctx.state && ctx.state.user;
      if (!user || !user.id) {
        return forbid(ctx, 'Authentification requise pour créer une entrée.');
      }
      const demandeurDocumentId = await getUserDocumentId(app, user.id);
      if (!demandeurDocumentId) {
        return forbid(ctx, 'Utilisateur introuvable dans la base d\'authentification.');
      }

      entree = await app.documents(ENTREE_UID).create({
        data: {
          reference,
          date_entree: body.date_entree,
          fournisseur: fournisseurId,
          direction: directionId,
          service: serviceId,
          responsable: body.responsable || null,
          // Créateur de l'entrée : déduit de la session, jamais du corps de
          // requête. La lecture demandeur est restreinte séparément par
          // direction pour alimenter l'écran « Réceptions ».
          demandeur: demandeurDocumentId,
          statut: estBrouillon ? 'brouillon' : 'en_attente',
        // Décision 1 : affectations nullables jusqu'à signature. Le
        // dépositaire est dérivé de la session quand il n'est pas fourni ;
        // chef_service_1/2 sont fixés par la première signature de chaque
        // rôle (voir sign()).
        affectation_depositaire:
          body.affectation_depositaire ||
          (ctx.state && ctx.state.user && (ctx.state.user.username || ctx.state.user.email)) ||
          null,
        affectation_chef_service_1: body.affectation_chef_service_1 || null,
        affectation_chef_service_2: body.affectation_chef_service_2 || null,
        qr_token: genererQrToken(),
          notes: body.notes || null,
          total: Math.round(lignes.reduce((s, l) => s + l.montant, 0) * 100) / 100,
          budget_general: body.budget_general || null,
          type_operation: body.type_operation || null,
          adresse_fournisseur: body.adresse_fournisseur || null,
          bon_livraison: body.bon_livraison || null,
          date_bon_livraison: body.date_bon_livraison || null,
          reference_marche: body.reference_marche || null,
          declaration_nom: body.declaration_nom || null,
          declaration_fonction: body.declaration_fonction || null,
          declaration_date: body.declaration_date || null,
        },
      });
    } catch (e) {
      return badRequest(ctx, `Création impossible : ${e.message}`);
    }

    // --- Rattachement organisationnel des nouvelles fiches ------------------
    // La fiche matériel porte désormais sa direction et son service (relations
    // du modèle material) ainsi que la localisation du service quand elle
    // existe : l'écran Équipements lit ces valeurs depuis la base au lieu
    // d'afficher « — ». Une valeur absente reste nulle (jamais inventée).
    let localisationDefaut = null;
    if (serviceId) {
      try {
        const svc = await app.documents('api::service.service').findOne({
          documentId: serviceId,
          fields: ['localisation'],
        });
        localisationDefaut = svc?.localisation || null;
      } catch (e) {
        app.log.warn(`[entree] Localisation du service non lue : ${e.message}`);
      }
    }

    // --- Création des lignes ------------------------------------------------
    for (let i = 0; i < lignes.length; i += 1) {
      const ligne = lignes[i];
      let materielId = ligne.materiel_id || null;
      if (!materielId && ligne.designation) {
        const existant = await findMaterielByDesignation(app, ligne.designation);
        if (existant) {
          materielId = existant.documentId;
        } else {
          // Aucune fiche : on la CRÉE avec la désignation EXACTE saisie (pas de
          // rapprochement approché — le serveur ne devine jamais). Sans fiche,
          // la ligne serait orpheline et son stock ne serait JAMAIS impacté à
          // la 3ᵉ signature : appliquerImpactStock saute les lignes sans
          // matériel, d'où un inventaire inférieur au stock réel.
          try {
            const prix = Number(ligne.valeur_unitaire);
            const fiche = await app.documents(MATERIEL_UID).create({
              data: {
                designation: ligne.designation.trim(),
                nomenclature: ligne.nomenclature || null,
                valeur_unitaire: Number.isFinite(prix) ? prix : null,
                quantite_stock: 0,
                statut: 'en_stock',
                direction: directionId || null,
                service: serviceId || null,
                localisation: localisationDefaut,
              },
            });
            materielId = fiche.documentId;
          } catch (e) {
            app.log.warn(
              `[entree] Fiche non créée pour « ${ligne.designation} » : ${e.message}`
            );
          }
        }
      }

      // Fiche DÉJÀ existante (rapprochement client ou désignation connue) :
      // on complète son rattachement organisationnel s'il est encore vide.
      // Une valeur déjà renseignée n'est JAMAIS écrasée.
      if (materielId && (directionId || serviceId || localisationDefaut)) {
        try {
          const fiche = await app.documents(MATERIEL_UID).findOne({
            documentId: materielId,
            populate: ['direction', 'service'],
          });
          const maj = {};
          if (directionId && !fiche?.direction) maj.direction = directionId;
          if (serviceId && !fiche?.service) maj.service = serviceId;
          if (localisationDefaut && !fiche?.localisation) maj.localisation = localisationDefaut;
          if (Object.keys(maj).length > 0) {
            await app.documents(MATERIEL_UID).update({
              documentId: materielId,
              data: maj,
            });
          }
        } catch (e) {
          app.log.warn(
            `[entree] Rattachement de la fiche non mis à jour : ${e.message}`
          );
        }
      }

      try {
        await app.documents(LIGNE_UID).create({
          data: {
            entree: entree.documentId,
            materiel: materielId,
            numero_ordre: ligne.numero_ordre || i + 1,
            numero: typeof ligne.numero === 'string' ? ligne.numero.trim() || null : null,
            designation: ligne.designation || null,
            reference: ligne.reference || null,
            espece: ligne.espece || null,
            unite: ligne.unite || null,
            quantite: Number(ligne.quantite),
            valeur_unitaire: Number(ligne.valeur_unitaire),
            montant: ligne.montant,
            nomenclature: ligne.nomenclature || null,
            piece_justificative: ligne.piece_justificative || null,
            observations: ligne.observations || null,
          },
        });
      } catch (e) {
        app.log.error(`[entree] Ligne ${i + 1} non créée : ${e.message}`);
        return erreurInterne(
          ctx,
          `L'entrée a été créée mais reste incomplète : la ligne ${i + 1} n'a pas pu être enregistrée. Vérifiez cette entrée avant de réessayer.`
        );
      }
    }

    const entreeComplete = await loadEntree(app, entree.documentId);
    const lignesAssociees = entreeComplete?.lignes ?? [];
    if (lignesAssociees.length !== lignes.length) {
      app.log.error(
        `[entree] Entrée ${entree.documentId} : ${lignes.length} ligne(s) demandée(s), ${lignesAssociees.length} rattachée(s).`
      );
      return erreurInterne(
        ctx,
        "L'entrée a été créée mais ses articles ne sont pas correctement rattachés. Vérifiez cette entrée avant de réessayer."
      );
    }
    const createur =
      (ctx.state && ctx.state.user && (ctx.state.user.username || ctx.state.user.email)) ||
      body.responsable ||
      '';
    await tracerMouvement(app, entreeComplete, 'Entrée créée', 'en_attente', null, createur);
    await journaliser(app, {
      userId: user && user.id,
      role: user && user.id ? await getRoleCode(app, user.id) : null,
      action: 'entree_creee',
      objet: entreeComplete && entreeComplete.documentId,
      details: {
        reference: entreeComplete && entreeComplete.reference,
        statut: entreeComplete && entreeComplete.statut,
      },
    });
    ctx.status = 201;
    return { data: entreeComplete };
  },

  /**
   * POST /api/entrees/:documentId/sign
   * Signature d'une entrée : { role: 'depositaire' | 'chef_service_1' | 'chef_service_2' }
   * - le rôle connecté doit correspondre au signataire demandé ;
   * - l'ordre du workflow est respecté (1 puis 2 puis 3) ;
   * - une signature déjà posée ne peut pas être re-signée (409) ;
   * - validation finale automatique à 3/3 avec impact stock unique.
   */
  async sign(ctx) {
    const app = strapi;
    const { documentId } = ctx.params;
    const body = (ctx.request.body && ctx.request.body.data) || ctx.request.body || {};
    const roleKey = body.role;

    if (!SIGNATURE_ROLES[roleKey]) {
      return badRequest(ctx, "Rôle de signature inconnu (depositaire, chef_service_1, chef_service_2).");
    }

    // --- Contrôle du rôle connecté ------------------------------------------
    const user = ctx.state && ctx.state.user;
    if (!user) {
      return forbid(ctx, 'Authentification requise pour signer une entrée.', 401);
    }
    const code = (await getRoleCode(app, user.id)).toLowerCase();

    // Le Demandeur ne signe jamais (garde-fou supplémentaire, redondant
    // avec roleGuard.js) : aucun rôle de signature ne lui est associé.
    if (code === DEMANDEUR_ROLE) {
      return forbid(ctx, "Votre rôle (Demandeur) ne permet pas de signer une entrée.");
    }

    // L'administrateur est en consultation seule : aucune signature.
    if (code === ADMIN_ROLE) {
      return forbid(
        ctx,
        "Le compte administrateur est en consultation seule : il ne peut pas signer une entrée."
      );
    }

    // Correspondance stricte entre le rôle connecté et la signature demandée.
    const roleCodesAutorises = ROLE_FOR_SIGNATURE[roleKey];
    if (!roleCodesAutorises.includes(code)) {
      return forbid(
        ctx,
        `Votre rôle ne permet pas d'apposer la signature « ${roleKey.replace(/_/g, ' ')} ».`
      );
    }

    const entree = await loadEntree(app, documentId);
    if (!entree) {
      ctx.status = 404;
      ctx.body = { error: { status: 404, name: 'NotFound', message: 'Entrée introuvable.' } };
      return ctx.body;
    }
    if (entree.statut === 'rejetee') {
      return badRequest(ctx, 'Cette entrée a été rejetée : signature impossible.');
    }

    // Photos de l'étape 2 (magasinier) : le stockage passe par le endpoint
    // standard d'upload de Strapi (POST /api/upload avec
    // ref=api::entree-ligne.entree-ligne, refId=<ligne>, field="photos") —
    // AUCUN mécanisme d'upload n'est recodé ici, et la signature ne dépend
    // JAMAIS des photos : un échec d'envoi ne peut ni bloquer ni annuler la
    // signature (elle est déjà actée). Cette liste sert uniquement à
    // renvoyer au client la correspondance numero_ordre → documentId, pour
    // qu'il rattache chaque photo à la BONNE ligne sans nouvel aller-retour.
    const ciblesPhotos = [];

    const config = SIGNATURE_ROLES[roleKey];

    // --- Double signature interdite ------------------------------------------
    if (entree[config.flag] === true) {
      return forbid(ctx, 'Cette signature a déjà été enregistrée et ne peut pas être modifiée.', 409);
    }

    // --- Ordre du workflow : les signatures précédentes doivent exister ------
    for (const [autreRole, autreConfig] of Object.entries(SIGNATURE_ROLES)) {
      if (autreConfig.order < config.order && entree[autreConfig.flag] !== true) {
        return badRequest(
          ctx,
          `Workflow respecté : la signature ${autreRole.replace(/_/g, ' ')} doit être apposée avant celle-ci.`
        );
      }
    }

    // --- Étape 2 : contrôle par article groupé avec la signature -------------
    // Le flux « Arrivée matériel » envoie la signature chef_service_1 ET le
    // détail du contrôle (etat/observations par ligne) en UN SEUL
    // appel : les lignes sont mises à jour AVANT de poser la signature
    // (tout ou rien — jamais un état intermédiaire incohérent). Sans
    // `controles` dans le corps, comportement historique inchangé
    // (MovementDetailModal / circuit EntriesPage-NewEntryPage).
    if (roleKey === 'chef_service_1' && Array.isArray(body.controles)) {
      const ETATS_VALIDES = ['neuf', 'bon', 'moyen', 'defaillant'];
      const lignes = entree.lignes || [];
      const manquants = [];
      const misesAJour = [];
      for (const ligne of lignes) {
        const controle = body.controles.find(
          (c) => Number(c && c.numero_ordre) === Number(ligne.numero_ordre)
        );
        const etatValide = controle && ETATS_VALIDES.includes(controle.etat);
        if (!etatValide) {
          manquants.push(ligne.designation || `Ligne ${ligne.numero_ordre}`);
          continue;
        }
        misesAJour.push({
          documentId: ligne.documentId,
          etat: controle.etat,
          observations:
            typeof controle.observations === 'string' && controle.observations.trim()
              ? controle.observations.trim()
              : null,
        });
        ciblesPhotos.push({
          numero_ordre: Number(ligne.numero_ordre),
          documentId: ligne.documentId,
          designation: ligne.designation || null,
        });
      }
      // Pas de valeur par défaut silencieuse : toute ligne sans état explicite
      // refuse la signature entière.
      if (manquants.length > 0) {
        return badRequest(
          ctx,
          `Contrôle incomplet : il manque l'état de ${manquants.length} article(s) — ${manquants.join(', ')}.`
        );
      }
      try {
        for (const maj of misesAJour) {
          const data = { etat: maj.etat };
          if (maj.observations) data.observations = maj.observations;
          await app.documents(LIGNE_UID).update({ documentId: maj.documentId, data });
        }
      } catch (e) {
        return badRequest(
          ctx,
          `Mise à jour du contrôle impossible : ${e.message}. Signature non posée.`
        );
      }
    }

    // --- Pose de la signature -------------------------------------------------
    // Décision 1 : la première signature de chaque rôle fixe son affectation
    // (une signature ne pouvant jamais être reposée, premier = unique).
    const signataire = user.username || user.email || `Utilisateur #${user.id}`;
    await app.documents(ENTREE_UID).update({
      documentId,
      data: {
        [config.flag]: true,
        [config.signerField]: signataire,
        [config.dateField]: new Date().toISOString(),
        [config.affectationField]: entree[config.affectationField] || signataire,
      },
    });

    // Recalcul du nombre de signatures
    const apres = await loadEntree(app, documentId);
    const nbSignatures = Object.values(SIGNATURE_ROLES).filter((c) => apres[c.flag] === true).length;

    let statutFinal = 'en_attente';
    if (nbSignatures === 3) {
      // Validation finale UNIQUEMENT ici (3/3) puis impact stock unique
      await app.documents(ENTREE_UID).update({ documentId, data: { statut: 'validee' } });
      statutFinal = 'validee';
      await appliquerImpactStock(app, { ...apres, documentId }, signataire);
    } else {
      // Signatures partielles (1/3 ou 2/3) : le statut passe à « verifiee »
      // dès la 1ʳᵉ signature (lacune préexistante : la valeur n'était calculée
      // que pour la réponse, jamais persistée — les GET ultérieurs renvoyaient
      // « en_attente »).
      await app.documents(ENTREE_UID).update({ documentId, data: { statut: 'verifiee' } });
      statutFinal = 'verifiee';
    }

    await tracerMouvement(
      app,
      apres,
      `Signature ${roleKey.replace(/_/g, ' ')}`,
      statutFinal,
      nbSignatures === 3 ? 'Entrée validée : les 3 signatures sont réunies. Stock mis à jour.' : null,
      signataire
    );

    const finale = await loadEntree(app, documentId);
    return {
      data: finale,
      meta: {
        signatures: nbSignatures,
        statut: statutFinal,
        // Cibles d'upload des photos (étape 2) : le client y joint ses Data
        // URLs via /api/upload APRÈS cette réponse — la signature est déjà
        // enregistrée, un échec d'envoi n'a donc aucun effet sur elle.
        lignesPhotos: ciblesPhotos,
      },
    };
  },

  /**
   * POST /api/entrees/:documentId/lignes
   * Ajoute les articles d'une entrée qui n'en a AUCUN (pièce reçue sans
   * saisie préalable des lignes) : sans eux, l'écran « Contrôle physique des
   * articles » du magasinier n'a rien à présenter et la pièce reste bloquée
   * dans « À traiter ».
   *
   * Garde-fous : authentification + rôle (jamais Demandeur ni Admin), entrée
   * existante, non validée / non rejetée, et AUCUNE ligne déjà rattachée —
   * l'endpoint ne sert qu'à combler une pièce vide, jamais à modifier des
   * articles existants (le contrôle se fait alors sur la fiche en place).
   */
  async ajouterLignes(ctx) {
    const app = strapi;
    const { documentId } = ctx.params;
    const user = ctx.state && ctx.state.user;

    if (!user || !user.id) {
      return forbid(ctx, 'Authentification requise.', 401);
    }
    const code = (await getRoleCode(app, user.id)).toLowerCase();
    if (code === DEMANDEUR_ROLE) {
      return forbid(ctx, "Votre rôle (Demandeur) ne permet pas d'ajouter des articles à une entrée.");
    }
    if (code === ADMIN_ROLE) {
      return forbid(
        ctx,
        "Le compte administrateur est en consultation seule : il ne peut pas ajouter d'articles."
      );
    }

    const body = (ctx.request.body && ctx.request.body.data) || ctx.request.body || {};
    const lignes = Array.isArray(body.lignes) ? body.lignes : [];
    if (lignes.length === 0) {
      return badRequest(ctx, 'Au moins un article est requis.');
    }

    const entree = await loadEntree(app, documentId);
    if (!entree) {
      ctx.status = 404;
      ctx.body = { error: { status: 404, name: 'NotFound', message: 'Entrée introuvable.' } };
      return ctx.body;
    }
    if (entree.statut === 'validee' || entree.statut === 'rejetee') {
      return badRequest(ctx, 'Une entrée validée ou rejetée ne peut plus recevoir d\'articles.');
    }
    if ((entree.lignes || []).length > 0) {
      return badRequest(
        ctx,
        'Cette entrée contient déjà des articles : le contrôle physique se fait sur les lignes existantes.'
      );
    }

    // Validation AVANT toute écriture : une liste invalide ne doit pas laisser
    // une entrée à moitié complétée.
    let propres;
    try {
      propres = lignes.map((ligne, i) => {
        const designation = String(ligne && ligne.designation ? ligne.designation : '').trim();
        const quantite = Number(ligne && ligne.quantite);
        const prix = Number(ligne && ligne.valeur_unitaire);
        if (!designation) {
          throw new Error(`Article ${i + 1} : la désignation est obligatoire.`);
        }
        if (!Number.isFinite(quantite) || quantite <= 0) {
          throw new Error(`Article ${i + 1} : la quantité doit être supérieure à 0.`);
        }
        if (!Number.isFinite(prix) || prix <= 0) {
          throw new Error(`Article ${i + 1} : le prix unitaire doit être strictement positif.`);
        }
        return {
          ...ligne,
          designation,
          quantite,
          valeur_unitaire: prix,
          montant: Math.round(quantite * prix * 100) / 100,
        };
      });
    } catch (e) {
      return badRequest(ctx, e.message);
    }

    try {
      for (let i = 0; i < propres.length; i += 1) {
        const ligne = propres[i];
        let materielId = ligne.materiel_id || null;
        if (!materielId) {
          const existant = await findMaterielByDesignation(app, ligne.designation);
          if (existant) {
            materielId = existant.documentId;
          } else {
            const fiche = await app.documents(MATERIEL_UID).create({
              data: {
                designation: ligne.designation,
                nomenclature: ligne.nomenclature || null,
                valeur_unitaire: ligne.valeur_unitaire,
                quantite_stock: 0,
                statut: 'en_stock',
              },
            });
            materielId = fiche.documentId;
          }
        }

        await app.documents(LIGNE_UID).create({
          data: {
            entree: documentId,
            materiel: materielId,
            numero_ordre: i + 1,
            designation: ligne.designation,
            reference: ligne.reference || null,
            espece: ligne.espece || null,
            unite: ligne.unite || 'unité',
            quantite: ligne.quantite,
            valeur_unitaire: ligne.valeur_unitaire,
            montant: ligne.montant,
            nomenclature: ligne.nomenclature || null,
            piece_justificative: ligne.piece_justificative || null,
            observations: ligne.observations || null,
          },
        });
      }
    } catch (e) {
      app.log.error(`[entree] Articles non ajoutés à ${documentId} : ${e.message}`);
      return badRequest(ctx, e.message);
    }

    const total = Math.round(propres.reduce((s, l) => s + l.montant, 0) * 100) / 100;
    await app.documents(ENTREE_UID).update({ documentId, data: { total } });

    const finale = await loadEntree(app, documentId);
    if (!finale || (finale.lignes || []).length !== propres.length) {
      return erreurInterne(
        ctx,
        "Les articles n'ont pas pu être rattachés à l'entrée. Vérifiez cette entrée avant de réessayer."
      );
    }

    await journaliser(app, {
      userId: user && user.id,
      role: code,
      action: 'entree_signee',
      objet: documentId,
      details: { signature: roleKey },
    });

    ctx.status = 201;
    return { data: finale };
  },

  /**
   * POST /api/entrees/:documentId/reject
   * Rejet d'une entrée par un responsable habilité (jamais un Demandeur).
   */
  async reject(ctx) {
    const app = strapi;
    const { documentId } = ctx.params;
    const user = ctx.state && ctx.state.user;

    if (!user) {
      return forbid(ctx, 'Authentification requise.', 401);
    }
    const code = (await getRoleCode(app, user.id)).toLowerCase();
    if (code === DEMANDEUR_ROLE) {
      return forbid(ctx, "Votre rôle (Demandeur) ne permet pas de rejeter une entrée.");
    }
    if (code === ADMIN_ROLE) {
      return forbid(
        ctx,
        "Le compte administrateur est en consultation seule : il ne peut pas rejeter une entrée."
      );
    }

    const entree = await loadEntree(app, documentId);
    if (!entree) {
      ctx.status = 404;
      ctx.body = { error: { status: 404, name: 'NotFound', message: 'Entrée introuvable.' } };
      return ctx.body;
    }
    if (entree.statut === 'validee') {
      return badRequest(ctx, 'Une entrée validée ne peut plus être rejetée.');
    }
    // Déjà rejetée : erreur explicite plutôt qu'un succès silencieux (le
    // mouvement et l'horodatage ne doivent pas être réécrits).
    if (entree.statut === 'rejetee') {
      return badRequest(ctx, 'Cette entrée a déjà été rejetée.');
    }

    await app.documents(ENTREE_UID).update({ documentId, data: { statut: 'rejetee' } });
    await tracerMouvement(
      app,
      entree,
      'Entrée rejetée',
      'rejetee',
      null,
      (user.username || user.email || '')
    );

    await journaliser(app, {
      userId: user.id,
      role: code,
      action: 'entree_rejetee',
      objet: documentId,
    });

    const finale = await loadEntree(app, documentId);
    return { data: finale };
  },
});
