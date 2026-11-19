'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  findUtilisateursParRoleEtDirection,
  findUtilisateursParDirection,
} = require('../src/utils/destinatairesNotifications');

function appMock(userIds) {
  return {
    documents(uid) {
      if (uid === 'api::direction.direction') {
        return {
          findOne: async () => ({
            id: 7,
            nom_direction: 'Direction des Ressources Humaines',
            abreviation: 'DRH',
          }),
        };
      }
      return {
        findMany: async () => [
          {
            id: 1,
            email: 'depositaire@example.mg',
            username: 'depositaire',
            department: 'DAF - Comptabilite',
            role: { type: 'depositaire' },
          },
          {
            id: 2,
            email: 'demandeur@example.mg',
            username: 'demandeur',
            department: 'DRH - Personnel',
            role: { type: 'demandeur' },
          },
          {
            id: 3,
            email: 'autre@example.mg',
            username: 'autre',
            department: 'DAF - Comptabilite',
            role: { type: 'comptable' },
          },
        ],
      };
    },
    db: {
      connection(table) {
        assert.equal(table, 'up_users_direction_lnk');
        return {
          where: ({ direction_id }) => {
            assert.equal(direction_id, 7);
            return { pluck: async () => userIds };
          },
        };
      },
    },
    log: { warn() {}, debug() {} },
  };
}

test('notifie les utilisateurs liés à la direction et ceux du département historique', async () => {
  const recipients = await findUtilisateursParDirection(appMock([1]), 'direction-7');

  assert.deepEqual(
    recipients.map(({ id, roleCode }) => [id, roleCode]),
    [
      [1, 'depositaire'],
      [2, 'demandeur'],
    ]
  );
});

test('retombe sur le nom ou l’abréviation du département si la relation direction manque', async () => {
  const recipients = await findUtilisateursParDirection(appMock([]), 'direction-7');

  assert.deepEqual(
    recipients.map(({ id, roleCode }) => [id, roleCode]),
    [[2, 'demandeur']]
  );
});

test('le ciblage par rôle conserve le repli sur la relation utilisateur peuplée', async () => {
  const app = {
    documents(uid) {
      if (uid === 'api::direction.direction') {
        return {
          findOne: async () => ({
            id: 7,
            nom_direction: 'Direction des Ressources Humaines',
            abreviation: 'DRH',
          }),
        };
      }
      throw new Error('service documents utilisateur indisponible');
    },
    db: {
      connection() {
        throw new Error('table de liaison indisponible');
      },
      query(uid) {
        assert.equal(uid, 'plugin::users-permissions.user');
        return {
          findMany: async () => [
            {
              id: 8,
              email: 'depositaire@example.mg',
              username: 'depositaire',
              direction: { documentId: 'direction-7' },
              role: { type: 'depositaire' },
            },
          ],
        };
      },
    },
    log: { warn() {}, debug() {} },
  };

  const recipients = await findUtilisateursParRoleEtDirection(
    app,
    'depositaire',
    'direction-7'
  );
  assert.deepEqual(recipients.map(({ id }) => id), [8]);
});
