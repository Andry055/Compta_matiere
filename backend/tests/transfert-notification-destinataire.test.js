'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

const UID_TRANSFERT = 'api::transfert.transfert';
const UID_DIRECTION = 'api::direction.direction';
const UID_USER = 'plugin::users-permissions.user';
const UID_OUTBOX = 'api::notification-outbox.notification-outbox';
const UID_MOUVEMENT = 'api::mouvement.mouvement';

const transferts = [];
const utilisateurs = [
  { id: 21, role: 'demandeur' },
  { id: 22, role: 'depositaire' },
  { id: 23, role: 'magasinier' },
  { id: 24, role: 'logistique' },
  { id: 25, role: 'comptable' },
].map((user) => ({
  ...user,
  email: `${user.role}@example.mg`,
  username: user.role,
}));
const outbox = [];
const mouvements = [];
let prochainId = 1;

const direction = {
  id: 42,
  documentId: 'direction-dest',
  nom_direction: 'Direction des Finances',
  abreviation: 'DF',
};

const transfert = {
  id: 1,
  documentId: 'transfert-001',
  reference: 'TRF-2026-001',
  date: '2026-11-17',
  direction: 'Direction Logistique',
  direction_destinataire: direction.nom_direction,
  service_source: 'Comptabilite Matiere',
  materiel: 'Ordinateur portable',
  quantite: 1,
  statut: 'en_attente',
  responsable_transfert_signed: true,
  depositaire_signed: true,
  logistique_signed: false,
};
transferts.push(transfert);

function rowSql(row) {
  return {
    id: row.id,
    recipient_id: row.recipientId,
    event_type: row.eventType,
    status: row.status,
    attempts: row.attempts,
    payload: row.payload,
  };
}

function matchingRows(conditions) {
  return outbox.filter((row) =>
    Object.entries(conditions).every(([key, value]) => row[key] === value)
  );
}

const app = {
  documents(uid) {
    if (uid === UID_TRANSFERT) {
      return {
        findOne: async ({ documentId }) =>
          transferts.find((row) => row.documentId === documentId) || null,
        update: async ({ documentId, data }) => {
          const row = transferts.find((item) => item.documentId === documentId);
          if (row) Object.assign(row, data);
          return row;
        },
      };
    }
    if (uid === UID_DIRECTION) {
      return {
        findOne: async ({ documentId }) =>
          documentId === direction.documentId ? direction : null,
        findMany: async () => [direction],
      };
    }
    if (uid === UID_USER) {
      return {
        findMany: async ({ where } = {}) => {
          const ids = where?.id?.$in;
          return utilisateurs
            .filter((user) => !ids || ids.includes(user.id))
            .map((user) => ({
              id: user.id,
              email: user.email,
              username: user.username,
              department: 'Direction des Finances - Service',
              role: { type: user.role },
            }));
        },
      };
    }
    if (uid === UID_OUTBOX) {
      return {
        findOne: async ({ where }) =>
          outbox.find((row) => row.cleUnicite === where.cleUnicite) || null,
        create: async ({ data }) => {
          const row = { id: prochainId++, ...data };
          outbox.push(row);
          return row;
        },
      };
    }
    if (uid === UID_MOUVEMENT) {
      return { create: async ({ data }) => mouvements.push(data) };
    }
    throw new Error(`Type de document non simulé : ${uid}`);
  },
  db: {
    query(uid) {
      assert.equal(uid, UID_USER);
      return {
        findOne: async ({ where }) => ({
          id: where.id,
          role: { type: 'logistique' },
        }),
      };
    },
    connection(table) {
      assert.equal(table, 'up_users_direction_lnk');
      return {
        where: ({ direction_id }) => {
          assert.equal(direction_id, direction.id);
          return { pluck: async () => utilisateurs.map((user) => user.id) };
        },
      };
    },
    async transaction(callback) {
      const trx = (table) => {
        assert.equal(table, 'notification_outboxes');
        return {
          where: (conditions) => ({
            update: (values) => {
              const rows = matchingRows(conditions);
              for (const row of rows) {
                for (const [key, value] of Object.entries(values)) {
                  row[key] =
                    value && value.__raw === 'attempts + 1'
                      ? Number(row.attempts || 0) + 1
                      : value;
                }
              }
              const result = Promise.resolve(rows.length);
              result.returning = async () => rows.map(rowSql);
              return result;
            },
          }),
        };
      };
      trx.raw = (sql) => ({ __raw: sql });
      return callback({ trx });
    },
  },
  log: { debug() {}, info() {}, warn() {}, error() {} },
};

global.strapi = app;

const cheminStrapi = require.resolve('@strapi/strapi');
require.cache[cheminStrapi] = {
  id: cheminStrapi,
  filename: cheminStrapi,
  loaded: true,
  exports: {
    factories: {
      createCoreController: (_uid, setup) => setup({ strapi: app }),
    },
  },
};

const cheminNotifications = require.resolve('../src/lib/notifications');
require.cache[cheminNotifications] = {
  id: cheminNotifications,
  filename: cheminNotifications,
  loaded: true,
  exports: { sseBroadcastToUser: () => 1 },
};

const controller = require('../src/api/transfert/controllers/transfert');

test('la signature finale notifie et cible tous les utilisateurs de la direction destinataire', async () => {
  const ctx = {
    params: { documentId: transfert.documentId },
    request: { body: { role: 'logistique' } },
    state: { user: { id: 90, username: 'chef-logistique' } },
  };

  const result = await controller.sign(ctx);

  assert.equal(result.data.statut, 'validee');
  assert.deepEqual(
    outbox.map((row) => [row.recipientId, row.recipientRole, row.eventType]),
    utilisateurs.map((user) => [user.id, user.role, 'transfert_valide'])
  );
  assert.ok(outbox.every((row) => row.status === 'sent'));
  assert.equal(outbox[0].payload.transferDocumentId, transfert.documentId);
  assert.equal(outbox[0].payload.direction, direction.nom_direction);
  assert.equal(outbox[0].payload.reference, transfert.reference);
});
