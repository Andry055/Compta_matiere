'use strict';

/**
 * Périmètre de lecture des transferts — page « Sorties » du Demandeur.
 *
 * Engagements verrouillés ici, sans démarrer Strapi :
 *
 *   1. un Demandeur ne reçoit QUE les transferts de SA direction (origine ou
 *      destination), filtre appliqué DANS la requête (avant pagination) ;
 *   2. la lecture unitaire renvoie 404 (jamais 403) pour un transfert d'une
 *      autre direction ;
 *   3. les routes GET sont authentifiées : sans session, aucune lecture ;
 *   4. le bootstrap accorde la permission de lecture à TOUS les profils
 *      connus (sans quoi la page Sorties serait vide partout) ;
 *   5. le rapprochement se fait sur le référentiel des directions : le
 *      département « DRH - … » désigne bien « Direction des Ressources
 *      Humaines » (nom stocké sur les transferts).
 */

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');

const racine = path.join(__dirname, '..');
const ROUTES = path.join(racine, 'src', 'api', 'transfert', 'routes', 'transfert.js');
const CONTROLEUR = path.join(
  racine,
  'src',
  'api',
  'transfert',
  'controllers',
  'transfert.js'
);
const BOOTSTRAP = path.join(racine, 'src', 'index.js');

const lire = (f) => fs.readFileSync(f, 'utf8');

test('le routeur expose des lectures authentifiées (périmètre direction)', () => {
  const routes = require(ROUTES).routes;

  const find = routes.find((r) => r.method === 'GET' && r.path === '/transferts');
  const findOne = routes.find(
    (r) => r.method === 'GET' && r.path === '/transferts/:id'
  );

  assert.ok(find, 'GET /transferts déclarée');
  assert.ok(findOne, 'GET /transferts/:id déclarée');
  assert.notStrictEqual(
    find.config && find.config.auth,
    false,
    'la liste exige une session : le périmètre du Demandeur en dépend'
  );
  assert.notStrictEqual(
    findOne.config && findOne.config.auth,
    false,
    'la lecture unitaire exige une session'
  );
  // Le handler core lit ctx.params.id : un paramètre nommé autrement
  // renverrait 404 sur TOUTES les lectures unitaires.
  assert.strictEqual(findOne.path, '/transferts/:id');
});

test('find applique le filtre direction dans la requête, avant pagination', () => {
  const source = lire(CONTROLEUR);

  assert.match(source, /isDemandeurSession\(app, ctx\)/);
  assert.match(source, /filtreDirection\(/);
  assert.match(source, /ctx\.query\.filters\s*=/);
  assert.match(source, /\$and:\s*\[ctx\.query\.filters,\s*filtres\]/);

  // Le filtre porte sur les DEUX côtés du transfert (origine et destination).
  assert.match(source, /direction:\s*\{\s*\$eqi:/);
  assert.match(source, /direction_destinataire:\s*\{\s*\$eqi:/);
});

test('le référentiel des directions rapproche « DRH » et son nom complet', () => {
  const source = lire(CONTROLEUR);

  assert.match(source, /api::direction\.direction/);
  assert.match(source, /nom_direction:\s*\{\s*\$eqi:/);
  assert.match(source, /abreviation:\s*\{\s*\$eqi:/);
  assert.match(source, /departement\.split\(' - '\)\[0\]/);
});

test('findOne renvoie 404 (jamais 403) pour un transfert hors direction', () => {
  const source = lire(CONTROLEUR);

  assert.match(source, /forbid\(ctx, 'Transfert introuvable\.', 404\)/);
  assert.match(source, /const documentId = ctx\.params\.id \|\| ctx\.params\.documentId;/);
  assert.match(source, /if \(!accessible\) return forbid/);
});

test('le bootstrap accorde la lecture des transferts à tous les profils', () => {
  const source = lire(BOOTSTRAP);

  assert.match(source, /api::transfert\.transfert\.find'/);
  assert.match(source, /api::transfert\.transfert\.findOne'/);
  assert.match(
    source,
    /\[\.\.\.Object\.values\(roles\), authenticated\]\.filter\(Boolean\)/,
    'chaque rôle connu reçoit la permission de lecture'
  );
});
