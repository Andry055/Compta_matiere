'use strict';

/**
 * Visite guidée de première utilisation — non-régression.
 *
 * Harnais `node --test`, sans démarrer Strapi : la logique de filtrage et de
 * reprise est pure, les règles de mot de passe aussi. Les chemins vérifient
 * que les tables demandées (`aide_vue`, `journal_actions`) et la colonne
 * `mdp_change` sont bien déclarées.
 */

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const RACINE = path.join(__dirname, '..');
const lire = (f) => fs.readFileSync(f, 'utf8');

const {
  BOUTONS,
  boutonsPourRole,
  boutonsRestants,
  boutonAutorise,
  boutonPublic,
} = require('../src/utils/aide');
const { validerChangementMotDePasse } = require('../src/utils/motDePasse');

const ROLES_CONNUS = [
  'admin',
  'depositaire',
  'magasinier',
  'logistique',
  'comptable',
  'demandeur',
];

/* ─────────────────────────── Configuration des textes ─────────────────────── */

test('aide.json : chaque bouton est complet et son identifiant est unique', () => {
  assert.ok(BOUTONS.length > 0);
  const ids = new Set();
  for (const bouton of BOUTONS) {
    assert.match(bouton.id, /^[a-z0-9-]{1,50}$/, `id invalide : ${bouton.id}`);
    assert.ok(!ids.has(bouton.id), `identifiant dupliqué : ${bouton.id}`);
    ids.add(bouton.id);
    for (const champ of ['label', 'section', 'titre', 'desc', 'what', 'need', 'who']) {
      assert.equal(
        typeof bouton[champ],
        'string',
        `${bouton.id} : champ ${champ} manquant`
      );
      assert.ok(bouton[champ].trim().length > 0, `${bouton.id} : ${champ} vide`);
    }
    assert.ok(Array.isArray(bouton.roles) && bouton.roles.length > 0);
    for (const role of bouton.roles) {
      assert.ok(ROLES_CONNUS.includes(role), `rôle inconnu : ${role}`);
    }
    assert.ok(
      ['menu', 'entete', 'page'].includes(bouton.emplacement),
      `${bouton.id} : emplacement invalide`
    );
    if (bouton.emplacement !== 'menu') {
      assert.equal(
        typeof bouton.target,
        'string',
        `${bouton.id} : target obligatoire hors du menu`
      );
    }
  }
  // Le catalogue doit couvrir bien plus que les seules rubriques du menu.
  assert.ok(BOUTONS.length >= 30, 'catalogue de boutons trop incomplet');
});

/* ─────────────────────────── Filtrage par rôle ───────────────────────────── */

test('le magasinier reçoit ses rubriques, ses actions et les boutons globaux', () => {
  const ids = boutonsPourRole('magasinier').map((b) => b.id);
  for (const id of [
    'global-assistant',
    'global-notifications',
    'entree-nouvelle',
    'sortie-nouvelle',
    'inventaire-lancer',
    'action-sortie-preparer',
    'action-entree-controler',
    'action-journal-exporter',
  ]) {
    assert.ok(ids.includes(id), `bouton manquant pour le magasinier : ${id}`);
  }
  assert.ok(!ids.includes('utilisateurs-gerer'));
  assert.ok(!ids.includes('action-demande-approuver'));
});

test('le comptable matière reçoit ses actions de contrôle et de rapport', () => {
  const ids = boutonsPourRole('comptable').map((b) => b.id);
  for (const id of [
    'inventaire-lancer',
    'mouvements-valider',
    'etat-stock-imprimer',
    'action-journal-exporter',
    'action-rapport-consulter',
  ]) {
    assert.ok(ids.includes(id), `bouton manquant pour le comptable : ${id}`);
  }
  assert.ok(!ids.includes('action-demande-approuver'));
});

test("l'administrateur reçoit les comptes, les paramètres et les actions autorisées", () => {
  const ids = boutonsPourRole('admin').map((b) => b.id);
  for (const id of [
    'utilisateurs-gerer',
    'parametres',
    'action-utilisateur-creer',
    'action-parametres-modifier',
  ]) {
    assert.ok(ids.includes(id), `bouton manquant pour l'admin : ${id}`);
  }
  assert.ok(!ids.includes('action-demande-creer'));
});

test('chaque rôle reçoit les contrôles globaux de la barre supérieure', () => {
  for (const role of ROLES_CONNUS) {
    const ids = boutonsPourRole(role).map((b) => b.id);
    for (const id of ['global-assistant', 'global-notifications', 'global-theme']) {
      assert.ok(ids.includes(id), `${role} : bouton global manquant ${id}`);
    }
  }
});

test("un bouton d'un autre rôle est refusé côté logique", () => {
  assert.equal(boutonAutorise('comptable', 'entree-nouvelle'), false);
  assert.equal(boutonAutorise('comptable', 'utilisateurs-gerer'), false);
  assert.equal(boutonAutorise('magasinier', 'entree-nouvelle'), true);
  assert.equal(boutonAutorise('magasinier', 'bouton-inconnu'), false);
});

test('un rôle inconnu ne reçoit aucun bouton', () => {
  assert.deepEqual(boutonsPourRole(''), []);
  assert.deepEqual(boutonsPourRole('invité'), []);
});

test('la réponse publique expose la cible et le libellé à chercher', () => {
  const brut = BOUTONS.find((b) => b.id === 'action-sortie-preparer');
  assert.ok(brut);
  const publique = boutonPublic(brut);
  assert.equal(publique.emplacement, 'page');
  assert.equal(publique.target, 'sortie-preparer');
  assert.equal(publique.recherche, 'Signer (1/3)');
});

/* ─────────────────────── Reprise après interruption ─────────────────────── */

test('la visite reprend uniquement sur les boutons non vus', () => {
  const total = boutonsPourRole('magasinier');
  const restants = boutonsRestants('magasinier', [
    'entree-nouvelle',
    'global-assistant',
  ]);
  assert.equal(restants.length, total.length - 2);
  assert.ok(!restants.some((b) => b.id === 'entree-nouvelle'));
  assert.ok(!restants.some((b) => b.id === 'global-assistant'));
  assert.ok(restants.some((b) => b.id === 'sortie-nouvelle'));
});

test('les boutons déjà vus sont ignorés même dans le désordre', () => {
  const restants = boutonsRestants('magasinier', [
    'inventaire-lancer',
    'entree-nouvelle',
  ]);
  assert.ok(!restants.some((b) => b.id === 'inventaire-lancer'));
  assert.ok(!restants.some((b) => b.id === 'entree-nouvelle'));
  assert.ok(restants.some((b) => b.id === 'sortie-nouvelle'));
});

test('un identifiant vu appartenant à un autre rôle ne masque rien', () => {
  const total = boutonsPourRole('comptable').length;
  const restants = boutonsRestants('comptable', ['entree-nouvelle']);
  assert.equal(restants.length, total);
});

test('tous les boutons vus : la visite est terminée', () => {
  const ids = boutonsPourRole('admin').map((b) => b.id);
  assert.deepEqual(boutonsRestants('admin', ids), []);
});

/* ───────────────────────── Changement de mot de passe ───────────────────── */

test('le nouveau mot de passe doit faire au moins 8 caractères', () => {
  const court = validerChangementMotDePasse({
    ancien: 'temp1234',
    nouveau: 'court12',
    confirmation: 'court12',
  });
  assert.equal(court.ok, false);
  assert.match(court.message, /8 caractères/);

  const valide = validerChangementMotDePasse({
    ancien: 'temp1234',
    nouveau: 'definitif123',
    confirmation: 'definitif123',
  });
  assert.deepEqual(valide, { ok: true });
});

test('les deux champs doivent être identiques', () => {
  const resultat = validerChangementMotDePasse({
    ancien: 'temp1234',
    nouveau: 'definitif123',
    confirmation: 'definitif124',
  });
  assert.equal(resultat.ok, false);
  assert.match(resultat.message, /ne correspondent pas/);
});

test('le nouveau mot de passe doit être différent du temporaire', () => {
  const resultat = validerChangementMotDePasse({
    ancien: 'temporaire123',
    nouveau: 'temporaire123',
    confirmation: 'temporaire123',
  });
  assert.equal(resultat.ok, false);
  assert.match(resultat.message, /différent/);
});

/* ───────────────────────── Schémas, routes, audit ───────────────────────── */

test('le content-type aide stocke dans la table aide_vue', () => {
  const schema = JSON.parse(
    lire(
      path.join(
        RACINE,
        'src',
        'api',
        'aide',
        'content-types',
        'aide',
        'schema.json'
      )
    )
  );
  assert.equal(schema.collectionName, 'aide_vue');
  assert.equal(schema.attributes.user_id.type, 'integer');
  assert.equal(schema.attributes.bouton.maxLength, 50);
  assert.equal(schema.attributes.vu_le.type, 'datetime');
});

test("le content-type d'audit stocke dans la table journal_actions", () => {
  const schema = JSON.parse(
    lire(
      path.join(
        RACINE,
        'src',
        'api',
        'audit-action',
        'content-types',
        'audit-action',
        'schema.json'
      )
    )
  );
  assert.equal(schema.collectionName, 'journal_actions');
  for (const champ of ['user_id', 'role', 'action', 'objet', 'details', 'date_action']) {
    assert.ok(schema.attributes[champ], `champ ${champ} manquant`);
  }
});

test('le schéma utilisateur déclare la colonne mdp_change', () => {
  const schema = JSON.parse(
    lire(
      path.join(
        RACINE,
        'src',
        'extensions',
        'users-permissions',
        'content-types',
        'user',
        'schema.json'
      )
    )
  );
  assert.equal(schema.attributes.mdp_change.type, 'boolean');
  assert.equal(schema.attributes.mdp_change.default, false);
});

test('le schéma utilisateur mémorise la visite automatique', () => {
  const schema = JSON.parse(
    lire(
      path.join(
        RACINE,
        'src',
        'extensions',
        'users-permissions',
        'content-types',
        'user',
        'schema.json'
      )
    )
  );
  assert.equal(schema.attributes.aide_auto_faite.type, 'boolean');
  assert.equal(schema.attributes.aide_auto_faite.default, false);
  assert.equal(schema.attributes.aide_auto_faite.private, true);
});

test('les quatre routes de la visite sont déclarées', () => {
  const routes = require('../src/api/aide/routes/aide').routes;
  assert.deepEqual(
    routes.map((r) => `${r.method} ${r.path}`).sort(),
    [
      'GET /aide/restante',
      'POST /aide/auto-vue',
      'POST /aide/reinitialiser',
      'POST /aide/vu',
    ]
  );
});

test('la route POST /api/mot-de-passe existe', () => {
  const routes = require('../src/api/session-role/routes/session-role').routes;
  const route = routes.find(
    (r) => r.method === 'POST' && r.path === '/mot-de-passe'
  );
  assert.ok(route, 'route POST /mot-de-passe manquante');
  assert.equal(route.handler, 'session-role.changeOwnPassword');
});
