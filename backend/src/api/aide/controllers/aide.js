'use strict';

/**
 * aide controller — visite guidée de première utilisation.
 *
 *   GET  /aide/restante      → boutons du rôle pas encore expliqués + auto
 *   POST /aide/vu            → enregistre un bouton comme expliqué
 *   POST /aide/auto-vue      → le guide automatique a été présenté une fois
 *   POST /aide/reinitialiser → vide l'historique pour revoir la visite
 *
 * Le rôle est TOUJOURS relu en base à partir du jeton (jamais envoyé par le
 * client) : un utilisateur ne peut ni voir ni marquer un bouton d'un autre
 * rôle. Toute écriture est aussi consignée dans `journal_actions`.
 */

const { getRoleCode } = require('../../../utils/roleGuard');
const {
  BOUTONS,
  boutonAutorise,
  boutonsPourRole,
  boutonsRestants,
  boutonPublic,
} = require('../../../utils/aide');
const { journaliser } = require('../../../utils/audit');

const AIDE_UID = 'api::aide.aide';

function utilisateur(ctx) {
  return (ctx.state && ctx.state.user) || null;
}

function erreur(ctx, status, name, message) {
  ctx.status = status;
  ctx.body = { error: { status, name, message } };
  return ctx.body;
}

async function boutonsVus(userId) {
  const lignes = await strapi.db.query(AIDE_UID).findMany({
    where: { user_id: userId },
    select: ['bouton'],
    limit: -1,
  });
  return (lignes || []).map((ligne) => ligne.bouton).filter(Boolean);
}

/** Le guide automatique a-t-il déjà été présenté à cet utilisateur ? */
async function autoDejaFaite(userId) {
  const utilisateurDb = await strapi.db
    .query('plugin::users-permissions.user')
    .findOne({
      where: { id: userId },
      select: ['aide_auto_faite'],
    });
  return utilisateurDb ? utilisateurDb.aide_auto_faite === true : false;
}

module.exports = {
  /**
   * GET /api/aide/restante
   * → { data: { role, boutons: [{ id, label, section, titre, desc, what,
   *      need, who }] } }
   */
  async restante(ctx) {
    const user = utilisateur(ctx);
    if (!user || !user.id) {
      return erreur(ctx, 401, 'UnauthorizedError', 'Connexion requise.');
    }
    const role = await getRoleCode(strapi, user.id);
    if (!role) {
      return erreur(
        ctx,
        403,
        'ForbiddenError',
        "Aucun rôle métier n'est associé à votre compte."
      );
    }

    let vus = [];
    try {
      vus = await boutonsVus(user.id);
    } catch (e) {
      strapi.log.warn(`[aide] Lecture de aide_vue impossible : ${e.message}`);
    }

    // `?tous=1` : catalogue complet du rôle, avec l'état « déjà expliqué ».
    // Utilisé par l'onglet « Tous les boutons » du panneau Assistant. Sans ce
    // paramètre, la réponse reste la liste des boutons RESTANTS (visite).
    const tous = String((ctx.query && ctx.query.tous) || '') === '1';
    const dejaVus = new Set(vus);
    const liste = tous
      ? boutonsPourRole(role).map((bouton) => ({
          ...boutonPublic(bouton),
          vu: dejaVus.has(bouton.id),
        }))
      : boutonsRestants(role, vus).map(boutonPublic);

    let auto = false;
    try {
      auto = !(await autoDejaFaite(user.id));
    } catch (e) {
      // En cas de lecture impossible, on n'impose pas un nouveau guide auto.
      strapi.log.warn(`[aide] Lecture de aide_auto_faite impossible : ${e.message}`);
    }

    return {
      data: {
        role,
        auto,
        boutons: liste,
      },
    };
  },

  /**
   * POST /api/aide/vu
   * Corps : { bouton: "entree-nouvelle" }
   * → { data: { bouton, vu_le, reste } }
   */
  async vu(ctx) {
    const user = utilisateur(ctx);
    if (!user || !user.id) {
      return erreur(ctx, 401, 'UnauthorizedError', 'Connexion requise.');
    }
    const body = (ctx.request.body && ctx.request.body.data) || ctx.request.body || {};
    const boutonId = String(body.bouton || body.id || '').trim();
    if (!boutonId) {
      return erreur(
        ctx,
        400,
        'ValidationError',
        'Le bouton à enregistrer est obligatoire.'
      );
    }
    if (!BOUTONS.some((bouton) => bouton.id === boutonId)) {
      return erreur(ctx, 400, 'ValidationError', 'Bouton de visite inconnu.');
    }

    const role = await getRoleCode(strapi, user.id);
    if (!role || !boutonAutorise(role, boutonId)) {
      return erreur(
        ctx,
        403,
        'ForbiddenError',
        "Ce bouton n'est pas autorisé pour votre rôle."
      );
    }

    const maintenant = new Date().toISOString();
    try {
      const existant = await strapi.db.query(AIDE_UID).findOne({
        where: { user_id: user.id, bouton: boutonId },
      });
      if (!existant) {
        await strapi.db.query(AIDE_UID).create({
          data: { user_id: user.id, bouton: boutonId, vu_le: maintenant },
        });
      }
    } catch (e) {
      strapi.log.error(`[aide] Écriture de aide_vue impossible : ${e.message}`);
      return erreur(
        ctx,
        500,
        'InternalServerError',
        "Impossible d'enregistrer le bouton de la visite."
      );
    }

    await journaliser(strapi, {
      userId: user.id,
      role,
      action: 'aide_bouton_vu',
      objet: boutonId,
      details: { bouton: boutonId },
    });

    let reste = null;
    try {
      const vus = await boutonsVus(user.id);
      reste = boutonsRestants(role, vus).length;
    } catch (e) {
      /* le compteur est indicatif */
    }

    return { data: { bouton: boutonId, vu_le: maintenant, reste } };
  },

  /**
   * POST /api/aide/auto-vue
   * Marque le guide automatique comme présenté. Idempotent : la relance
   * manuelle (« Revoir la visite guidée ») ne remet jamais ce drapeau à false.
   */
  async autoVue(ctx) {
    const user = utilisateur(ctx);
    if (!user || !user.id) {
      return erreur(ctx, 401, 'UnauthorizedError', 'Connexion requise.');
    }
    const role = await getRoleCode(strapi, user.id);
    try {
      await strapi.db.query('plugin::users-permissions.user').update({
        where: { id: user.id },
        data: { aide_auto_faite: true },
      });
    } catch (e) {
      strapi.log.error(`[aide] Écriture de aide_auto_faite impossible : ${e.message}`);
      return erreur(
        ctx,
        500,
        'InternalServerError',
        "Impossible d'enregistrer la visite automatique."
      );
    }

    await journaliser(strapi, {
      userId: user.id,
      role,
      action: 'aide_auto_vue',
      objet: 'visite_guidee',
    });

    return { data: { ok: true, auto: false } };
  },

  /**
   * POST /api/aide/reinitialiser
   * Vide l'historique de CET utilisateur pour relancer toute la visite.
   * Le drapeau `aide_auto_faite` n'est pas modifié : la relance reste manuelle.
   */
  async reinitialiser(ctx) {
    const user = utilisateur(ctx);
    if (!user || !user.id) {
      return erreur(ctx, 401, 'UnauthorizedError', 'Connexion requise.');
    }
    const role = await getRoleCode(strapi, user.id);
    try {
      await strapi.db.query(AIDE_UID).deleteMany({
        where: { user_id: user.id },
      });
    } catch (e) {
      strapi.log.error(`[aide] Réinitialisation impossible : ${e.message}`);
      return erreur(
        ctx,
        500,
        'InternalServerError',
        'Impossible de réinitialiser la visite guidée.'
      );
    }

    await journaliser(strapi, {
      userId: user.id,
      role,
      action: 'aide_reinitialisee',
      objet: 'visite_guidee',
    });

    return {
      data: {
        ok: true,
        boutons: boutonsRestants(role, []).map(boutonPublic),
      },
    };
  },
};
