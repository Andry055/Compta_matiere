'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const knexFactory = require('knex');
const migration = require('../database/migrations/20261117110000_remove-conforme-entree-ligne');

test('la migration supprime la colonne conforme de entree_lignes', async (t) => {
  const knex = knexFactory({
    client: 'better-sqlite3',
    connection: { filename: ':memory:' },
    useNullAsDefault: true,
  });
  t.after(() => knex.destroy());

  await knex.schema.createTable('entree_lignes', (table) => {
    table.increments('id');
    table.boolean('conforme');
  });

  await knex.transaction((trx) => migration.up(trx));
  assert.strictEqual(await knex.schema.hasColumn('entree_lignes', 'conforme'), false);

  await knex.transaction((trx) => migration.down(trx));
  assert.strictEqual(await knex.schema.hasColumn('entree_lignes', 'conforme'), true);
});
