'use strict';

/**
 * Migration « première utilisation ».
 *
 * 1. Ajoute `up_users.mdp_change` (booléen) si elle manque et recopie l'état
 *    des comptes existants depuis `must_change_password`.
 * 2. Garantit l'unicité (user_id, bouton) dans `aide_vue`.
 *
 * Les tables `aide_vue` et `journal_actions` sont créées par la synchronisation
 * de schéma Strapi à partir des content-types `api::aide.aide` et
 * `api::audit-action.audit-action`. Cette migration ne crée donc que ce que
 * Strapi ne peut pas déduire, et reste sans effet si les tables n'existent pas
 * encore (le bootstrap la rejoue au démarrage suivant).
 */

const TABLE_AIDE = 'aide_vue';
const TABLE_AUDIT = 'journal_actions';

module.exports = {
  async up(knex) {
    if (await knex.schema.hasTable('up_users')) {
      const aColonne = await knex.schema.hasColumn('up_users', 'mdp_change');
      if (!aColonne) {
        await knex.schema.alterTable('up_users', (table) => {
          table.boolean('mdp_change').notNullable().defaultTo(false);
        });
      }
      // Comptes déjà en service : mdp_change = true s'ils n'ont plus à changer
      // leur mot de passe. On ne touche qu'aux lignes encore à false.
      if (await knex.schema.hasColumn('up_users', 'must_change_password')) {
        await knex('up_users')
          .whereRaw('COALESCE(must_change_password, false) = false')
          .update({ mdp_change: true });
      }
    }

    if (await knex.schema.hasTable(TABLE_AIDE)) {
      try {
        await knex.raw(
          `CREATE UNIQUE INDEX IF NOT EXISTS aide_vue_user_bouton_unique ON ${TABLE_AIDE} (user_id, bouton)`
        );
      } catch (e) {
        // Index déjà présent sous un autre nom : l'unicité est aussi contrôlée
        // par le contrôleur, on ne bloque pas le démarrage.
      }
    }

    if (await knex.schema.hasTable(TABLE_AUDIT)) {
      try {
        await knex.raw(
          `CREATE INDEX IF NOT EXISTS journal_actions_date_idx ON ${TABLE_AUDIT} (date_action)`
        );
      } catch (e) {
        /* index facultatif */
      }
    }
  },

  async down(knex) {
    if (await knex.schema.hasTable(TABLE_AIDE)) {
      try {
        await knex.raw('DROP INDEX IF EXISTS aide_vue_user_bouton_unique');
      } catch (e) {
        /* ignore */
      }
    }
    if (await knex.schema.hasTable(TABLE_AUDIT)) {
      try {
        await knex.raw('DROP INDEX IF EXISTS journal_actions_date_idx');
      } catch (e) {
        /* ignore */
      }
    }
    // `up_users.mdp_change` n'est pas retirée : le content-type users-permissions
    // déclare l'attribut, une suppression casserait le démarrage.
  },
};
