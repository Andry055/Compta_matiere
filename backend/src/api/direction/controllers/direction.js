'use strict';

const { createCoreController } = require('@strapi/strapi').factories;
const {
  getRoleCode,
  ADMIN_ROLE,
  forbid,
} = require('../../../utils/roleGuard');

const DIRECTION_UID = 'api::direction.direction';

function refusValidation(ctx, message) {
  ctx.status = 400;
  ctx.body = {
    error: { status: 400, name: 'ValidationError', message },
  };
}

module.exports = createCoreController(DIRECTION_UID, ({ strapi }) => ({
  async createDirection(ctx) {
    const user = ctx.state && ctx.state.user;
    if (!user || !user.id) {
      return forbid(ctx, 'Authentification requise.');
    }

    const code = await getRoleCode(strapi, user.id);
    if (code !== ADMIN_ROLE) {
      return forbid(ctx, "Seul l'administrateur peut créer une direction.");
    }

    const body = ctx.request.body || {};
    const data = body.data || body;
    const nom = String(data.nom_direction || '').trim();
    if (!nom) {
      return refusValidation(ctx, 'Le nom de la direction est requis.');
    }

    const existantes = await strapi
      .documents(DIRECTION_UID)
      .findMany({ limit: -1 });
    const doublon = (existantes || []).some(
      (direction) =>
        String(direction.nom_direction || '').trim().toLowerCase() ===
        nom.toLowerCase()
    );
    if (doublon) {
      ctx.status = 409;
      ctx.body = {
        error: {
          status: 409,
          name: 'ApplicationError',
          message: `La direction « ${nom} » existe déjà.`,
        },
      };
      return ctx.body;
    }

    const donnees = {
      nom_direction: nom,
      description: String(data.description || '').trim(),
      directeur: String(data.directeur || '').trim(),
      localisation: String(data.localisation || '').trim(),
    };
    const email = String(data.directeur_email || '').trim();
    if (email) donnees.directeur_email = email;
    const abreviation = String(data.abreviation || '').trim();
    if (abreviation) donnees.abreviation = abreviation;

    const direction = await strapi.documents(DIRECTION_UID).create({
      data: donnees,
      status: 'published',
    });

    ctx.status = 201;
    ctx.body = { data: direction };
  },

  async updateDirection(ctx) {
    const user = ctx.state && ctx.state.user;
    if (!user || !user.id) {
      return forbid(ctx, 'Authentification requise.');
    }
    const code = await getRoleCode(strapi, user.id);
    if (code !== ADMIN_ROLE) {
      return forbid(ctx, "Seul l'administrateur peut modifier une direction.");
    }

    const idParam = ctx.params && ctx.params.id;
    const body = ctx.request.body || {};
    const data = body.data || body;

    const idNum = Number(idParam || data.id);
    if (!Number.isInteger(idNum) || idNum <= 0) {
      return refusValidation(ctx, 'Identifiant de direction invalide.');
    }
    const direction = await strapi.db.query(DIRECTION_UID).findOne({ where: { id: idNum } });
    if (!direction) {
      return refusValidation(ctx, 'Direction introuvable.');
    }

    const donnees = {};
    const nom = String(data.nom_direction || data.name || '').trim();
    if (nom) donnees.nom_direction = nom;
    if (data.description !== undefined) donnees.description = String(data.description || '').trim();
    if (data.directeur !== undefined || data.director !== undefined)
      donnees.directeur = String(data.directeur || data.director || '').trim();
    if (data.directeur_email !== undefined || data.directorEmail !== undefined)
      donnees.directeur_email = String(data.directeur_email || data.directorEmail || '').trim();
    if (data.localisation !== undefined || data.location !== undefined)
      donnees.localisation = String(data.localisation || data.location || '').trim();
    if (data.abreviation !== undefined) donnees.abreviation = String(data.abreviation || '').trim();

    const now = Date.now();
    if (Object.keys(donnees).length > 0) {
      donnees.updated_at = now;
      await strapi.db.query(DIRECTION_UID).update({ where: { id: idNum }, data: donnees });
    }

    const updated = await strapi.db.query(DIRECTION_UID).findOne({
      where: { id: idNum },
    });
    ctx.status = 200;
    ctx.body = { data: updated };
  },
}));