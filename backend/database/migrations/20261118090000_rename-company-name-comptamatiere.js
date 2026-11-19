'use strict';

module.exports = {
  async up(knex) {
    const tableName = 'parametres_systeme';
    if (await knex.schema.hasTable(tableName)) {
      await knex(tableName)
        .where('company_name', 'AssetTrack')
        .update({ company_name: 'ComptaMatiere' });
    }
  },

  async down(knex) {
    const tableName = 'parametres_systeme';
    if (await knex.schema.hasTable(tableName)) {
      await knex(tableName)
        .where('company_name', 'ComptaMatiere')
        .update({ company_name: 'AssetTrack' });
    }
  },
};
