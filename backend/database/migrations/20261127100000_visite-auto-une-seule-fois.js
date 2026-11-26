'use strict';

/**
 * Migration « visite automatique une seule fois ».
 *
 * `up_users.aide_auto_faite` mémorise que le guide automatique a déjà été
 * présenté à l'utilisateur. Il ne doit plus se relancer à chaque ouverture du
 * projet ; seul le bouton « Revoir la visite guidée » le relance.
 *
 * Les comptes existants qui ont déjà au moins un bouton dans `aide_vue` sont
 * marqués comme ayant vu le guide : ils ne subiront pas un nouveau lancement
 * automatique après la mise à jour. Les nouveaux comptes restent à false.
 */

const TABLE_USERS = 'up_users';
const TABLE_AIDE = 'aide_vue';

module.exports = {
  async up(knex) {
    if (!(await knex.schema.hasTable(TABLE_USERS))) return;

    const aColonne = await knex.schema.hasColumn(TABLE_USERS, 'aide_auto_faite');
    if (!aColonne) {
      await knex.schema.alterTable(TABLE_USERS, (table) => {
        table.boolean('aide_auto_faite').notNullable().defaultTo(false);
      });
    }

    if (await knex.schema.hasTable(TABLE_AIDE)) {
      const dejaVus = knex(TABLE_AIDE).select('user_id').whereNotNull('user_id');
      await knex(TABLE_USERS)
        .whereIn('id', dejaVus)
        .update({ aide_auto_faite: true });
    }
  },

  async down() {
    // La colonne est déclarée par le content-type users-permissions : la
    // retirer casserait le démarrage. On laisse donc la valeur en place.
  },
};
