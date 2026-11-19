'use strict';

module.exports = {
  async up(knex) {
    const tableName = 'entree_lignes';
    if (
      (await knex.schema.hasTable(tableName)) &&
      (await knex.schema.hasColumn(tableName, 'conforme'))
    ) {
      await knex.schema.alterTable(tableName, (table) => {
        table.dropColumn('conforme');
      });
    }
  },

  async down(knex) {
    const tableName = 'entree_lignes';
    if (
      (await knex.schema.hasTable(tableName)) &&
      !(await knex.schema.hasColumn(tableName, 'conforme'))
    ) {
      await knex.schema.alterTable(tableName, (table) => {
        table.boolean('conforme');
      });
    }
  },
};
