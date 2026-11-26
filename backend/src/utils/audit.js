'use strict';

/**
 * Journal d'audit applicatif (`journal_actions`).
 *
 * Écriture uniquement : une ligne par action importante. L'échec d'audit ne
 * doit jamais empêcher l'action métier de réussir — l'erreur est journalisée
 * dans les logs Strapi, puis ignorée.
 */

const UID = 'api::audit-action.audit-action';

/**
 * @param {object} strapi instance Strapi
 * @param {{ userId?: number, role?: string, action: string, objet?: string, details?: object }} entree
 */
async function journaliser(strapi, entree) {
  if (!strapi || !entree || !entree.action) return false;
  try {
    await strapi.db.query(UID).create({
      data: {
        user_id: Number.isInteger(entree.userId) ? entree.userId : null,
        role: String(entree.role || '').slice(0, 50) || null,
        action: String(entree.action).slice(0, 50),
        objet: String(entree.objet || '').slice(0, 120) || null,
        details:
          entree.details === undefined || entree.details === null
            ? null
            : entree.details,
        date_action: new Date().toISOString(),
      },
    });
    return true;
  } catch (e) {
    strapi.log.warn(`[audit] Écriture impossible : ${e.message}`);
    return false;
  }
}

module.exports = { journaliser, UID };
