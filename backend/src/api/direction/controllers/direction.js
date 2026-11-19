'use strict';

/**
 * direction controller
 *
 * Lecture : routeur core (`find` / `findOne`).
 * Écriture : action custom `createDirection`, réservée au rôle admin
 * applicatif. Elle écrit dans la table `directions` et crée les services
 * saisis dans la même opération, en statut publié pour qu'ils soient
 * immédiatement visibles par `GET /api/directions`.
 */

const { createCoreController } = require('@strapi/strapi').factories;
const {
  getRoleCode,
  ADMIN_ROLE,
  forbid,
} = require('../../../utils/roleGuard');

const DIRECTION_UID = 'api::direction.direction';
const SERVICE_UID = 'api::service.service';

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

    for (const service of Array.isArray(data.services) ? data.services : []) {
      const nomService = String(service.nom_service || '').trim();
      if (!nomService) continue;

      const donneesService = {
        nom_service: nomService,
        description: String(service.description || '').trim(),
        responsable: String(service.responsable || '').trim(),
        localisation: String(service.localisation || '').trim(),
        direction: direction.documentId,
      };
      const emailService = String(service.responsable_email || '').trim();
      if (emailService) donneesService.responsable_email = emailService;

      await strapi.documents(SERVICE_UID).create({
        data: donneesService,
        status: 'published',
      });
    }

    ctx.status = 201;
    ctx.body = { data: direction };
  },
}));
