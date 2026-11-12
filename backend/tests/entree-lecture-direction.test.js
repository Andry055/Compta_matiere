'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { getDirectionIdsDuUtilisateur } = require('../src/utils/directionUtilisateur');

const controllerSource = fs.readFileSync(
  path.join(__dirname, '..', 'src', 'api', 'entree', 'controllers', 'entree.js'),
  'utf8'
);

test('résout la direction du demandeur depuis le département/abréviation', async () => {
  const findMany = async (options) => {
    assert.equal(options.filters.$or[0].nom_direction.$eqi, 'DRH');
    assert.equal(options.filters.$or[1].abreviation.$eqi, 'DRH');
    return [{ documentId: 'direction-drh' }];
  };
  const strapi = { documents: () => ({ findMany }) };

  assert.deepEqual(
    await getDirectionIdsDuUtilisateur(strapi, {
      department: 'DRH - Service du Personnel',
    }),
    ['direction-drh']
  );
});

test('privilégie la relation direction du profil enregistrée en base', async () => {
  const strapi = {
    db: {
      query: (uid) => {
        assert.equal(uid, 'plugin::users-permissions.user');
        return {
          findOne: async (options) => {
            assert.deepEqual(options, {
              where: { id: 21 },
              populate: { direction: true },
            });
            return { direction: { documentId: 'direction-profil' } };
          },
        };
      },
    },
    documents: () => ({
      findMany: async () => {
        assert.fail('Le département ne doit pas remplacer la relation en base');
      },
    }),
  };

  assert.deepEqual(
    await getDirectionIdsDuUtilisateur(strapi, {
      id: 21,
      department: 'DAF - Ancien service',
    }),
    ['direction-profil']
  );
});

test('le demandeur ne reçoit aucune direction si son profil ne donne pas de département', async () => {
  let queried = false;
  const strapi = {
    documents: () => ({
      findMany: async () => {
        queried = true;
        return [];
      },
    }),
  };

  assert.deepEqual(await getDirectionIdsDuUtilisateur(strapi, {}), []);
  assert.equal(queried, false);
});

test('les lectures des entrées appliquent le périmètre de direction dans find et findOne', () => {
  assert.match(
    controllerSource,
    /filters:\s*\{\s*direction:\s*\{\s*documentId:\s*\{\s*\$in:\s*directionIds\s*\}\s*\}\s*\}/
  );
  assert.match(
    controllerSource,
    /async find\(ctx\)\s*\{[\s\S]*?documentIdsDeDirection\(strapi,\s*ctx\.state\.user\)[\s\S]*?withEntreeScopeFilter\(ctx,\s*entreesDeDirection\)/
  );
  assert.match(
    controllerSource,
    /async findOne\(ctx\)\s*\{[\s\S]*?documentIdsDeDirection\(strapi,\s*ctx\.state\.user\)[\s\S]*?entreesDeDirection\.includes\(documentId\)/
  );
});

test('la lecture des entrées du demandeur peuple les lignes et leur matériel', () => {
  assert.match(
    controllerSource,
    /async find\(ctx\)\s*\{[\s\S]*?withEntreeLignesPopulate\(ctx\)/
  );
  assert.match(
    controllerSource,
    /function withEntreeLignesPopulate\(ctx\)[\s\S]*?lignes:\s*\{[\s\S]*?populate:\s*\{[\s\S]*?materiel:\s*relations\.materiel\s*\|\|\s*true/
  );
});
