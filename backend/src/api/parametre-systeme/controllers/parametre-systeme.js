'use strict';

/**
 * parametre-systeme controller
 *
 * Paramètres de l'application (une seule ligne, kind « singleType »).
 *
 * Contrat :
 *  - GET  /api/parametre-systeme  : lecture pour tout utilisateur connecté ;
 *  - PUT  /api/parametre-systeme  : écriture RÉSERVÉE au rôle « admin »
 *    (les autres profils sont en consultation seule).
 *
 * Le corps de la requête est réduit à une liste blanche de champs connus :
 * un client ne peut donc pas écrire de champ technique (createdAt, etc.) ni
 * de champ non prévu. Les valeurs sont converties dans leur type attendu
 * avant l'écriture en base.
 */

const { createCoreController } = require('@strapi/strapi').factories;
const { getRoleCode } = require('../../../utils/roleGuard');

/** Champ API → type attendu en base. */
const CHAMPS = {
  password_expiry: 'integer',
  session_timeout: 'integer',
  two_factor_enabled: 'boolean',
  backup_frequency: 'string',
  log_level: 'string',
  max_file_size: 'integer',
  maintenance_mode: 'boolean',
  email_notifications: 'boolean',
  push_notifications: 'boolean',
  sms_notifications: 'boolean',
  alert_threshold: 'integer',
  theme: 'string',
  language: 'string',
  date_format: 'string',
  timezone: 'string',
  company_name: 'string',
  company_email: 'string',
  support_email: 'string',
  max_users: 'integer',
  mini_journal_page_size: 'integer',
};

function convertir(valeur, type) {
  if (valeur === null || valeur === undefined) return undefined;
  if (type === 'boolean') return valeur === true || valeur === 'true';
  if (type === 'integer') {
    const nombre = Number(valeur);
    return Number.isFinite(nombre) ? Math.trunc(nombre) : undefined;
  }
  return String(valeur).trim();
}

module.exports = createCoreController(
  'api::parametre-systeme.parametre-systeme',
  ({ strapi }) => ({
    async update(ctx) {
      const utilisateur = ctx.state && ctx.state.user;
      const role = utilisateur && utilisateur.id
        ? await getRoleCode(strapi, utilisateur.id)
        : '';
      if (role !== 'admin') {
        ctx.status = 403;
        ctx.body = {
          error: {
            status: 403,
            name: 'ForbiddenError',
            message: "Seul l'administrateur peut modifier les paramètres système.",
          },
        };
        return ctx.body;
      }

      const recu = (ctx.request.body && ctx.request.body.data) || {};
      const data = {};
      for (const [champ, type] of Object.entries(CHAMPS)) {
        const valeur = convertir(recu[champ], type);
        if (valeur !== undefined) data[champ] = valeur;
      }
      if (Object.keys(data).length === 0) {
        ctx.status = 400;
        ctx.body = {
          error: {
            status: 400,
            name: 'ValidationError',
            message: 'Aucun paramètre valide à enregistrer.',
          },
        };
        return ctx.body;
      }

      ctx.request.body = { data };
      return super.update(ctx);
    },
  })
);
