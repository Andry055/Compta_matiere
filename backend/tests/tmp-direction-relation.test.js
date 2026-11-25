'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const RACINE_BACKEND = path.resolve(__dirname, '..');
const SUBDOSSIER = path.join(RACINE_BACKEND, '.tmp');
const FICHIER_BASE = path.join(SUBDOSSIER, 'dirrel.db');
fs.mkdirSync(SUBDOSSIER, { recursive: true });
process.env.DATABASE_FILENAME = path.join('.tmp', 'dirrel.db');

if (fs.existsSync(FICHIER_BASE)) fs.rmSync(FICHIER_BASE, { force: true });

const { createStrapi } = require('@strapi/strapi');

let strapi;

test.before(async () => {
  strapi = createStrapi({ appDir: RACINE_BACKEND, distDir: RACINE_BACKEND, autoReload: false, serveAdminPanel: false });
  await strapi.load();
});

test.after(async () => {
  if (strapi) await strapi.destroy();
  try { fs.rmSync(FICHIER_BASE, { force: true }); } catch {}
});

test('direction-service relation via document service', async () => {
  const direction = await strapi.documents('api::direction.direction').create({
    data: { nom_direction: 'Dir Test Rel', description: 'd', directeur: 'Dr', localisation: 'loc' },
    status: 'published',
  });
  console.log('direction', direction.id, direction.documentId);
  const service = await strapi.documents('api::service.service').create({
    data: { nom_service: 'Svc Test Rel', direction: direction.documentId },
    status: 'published',
  });
  console.log('service', service.id, service.documentId, 'direction=', service.direction);
  const reloaded = await strapi.documents('api::service.service').findOne({ documentId: service.documentId, populate: { direction: true } });
  console.log('reloaded service direction=', reloaded.direction);
  const dirReloaded = await strapi.documents('api::direction.direction').findOne({ documentId: direction.documentId, populate: { services: true } });
  console.log('dir services=', dirReloaded.services);
  assert.ok(reloaded.direction, 'service.direction should be linked');
  assert.ok(Array.isArray(dirReloaded.services) && dirReloaded.services.length === 1, 'direction.services should include service');
});