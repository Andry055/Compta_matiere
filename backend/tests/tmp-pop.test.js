'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const RACINE_BACKEND = path.resolve(__dirname, '..');
process.env.DATABASE_FILENAME = '.tmp/data.db';
const { createStrapi } = require('@strapi/strapi');
let strapi;
test.before(async () => {
  strapi = createStrapi({ appDir: RACINE_BACKEND, distDir: RACINE_BACKEND, autoReload: false, serveAdminPanel: false });
  await strapi.load();
});
test.after(async () => { if (strapi) await strapi.destroy(); });
test('populate direction services', async () => {
  const dirs = await strapi.documents('api::direction.direction').findMany({ populate: { services: true } });
  console.log('count', dirs.length);
  console.log('first services', dirs[0]?.services);
  const svc = await strapi.documents('api::service.service').findMany({ populate: { direction: true } });
  console.log('service count', svc.length);
  console.log('first service direction', svc[0]?.direction);
});
