'use strict';

/**
 * Logique pure de la visite guidée.
 *
 * Le fichier `config/aide.json` est la SEULE source des textes. Ce module le
 * lit, filtre les boutons selon le rôle et calcule ce qui reste à expliquer.
 * Il ne touche pas à la base : les contrôleurs s'en servent, les tests aussi.
 */

const cheminConfig = require('path').join(__dirname, '..', '..', 'config', 'aide.json');
const CONFIG = require(cheminConfig);

const BOUTONS = Array.isArray(CONFIG.boutons) ? CONFIG.boutons : [];

/** Normalise un rôle Strapi (`Dépositaire`, `depositaire `…). */
function normaliserRole(role) {
  return String(role || '')
    .trim()
    .toLowerCase();
}

/** Tous les boutons autorisés pour un rôle, dans l'ordre de la config. */
function boutonsPourRole(role) {
  const code = normaliserRole(role);
  if (!code) return [];
  return BOUTONS.filter(
    (bouton) => Array.isArray(bouton.roles) && bouton.roles.includes(code)
  );
}

/** Un bouton existe-t-il ET est-il autorisé pour ce rôle ? */
function boutonAutorise(role, id) {
  const code = normaliserRole(role);
  return boutonsPourRole(code).some((bouton) => bouton.id === id);
}

/**
 * Boutons restant à expliquer.
 * `vus` peut contenir des identifiants d'un autre rôle : ils sont ignorés.
 */
function boutonsRestants(role, vus) {
  const dejaVus = new Set(
    (Array.isArray(vus) ? vus : [])
      .map((id) => String(id || '').trim())
      .filter(Boolean)
  );
  return boutonsPourRole(role).filter((bouton) => !dejaVus.has(bouton.id));
}

/** Version publique d'un bouton (aucun champ interne, tout est déjà public). */
function boutonPublic(bouton) {
  return {
    id: bouton.id,
    label: bouton.label,
    section: bouton.section,
    emplacement: bouton.emplacement || 'menu',
    ...(bouton.target ? { target: bouton.target } : {}),
    ...(bouton.recherche ? { recherche: bouton.recherche } : {}),
    titre: bouton.titre,
    desc: bouton.desc,
    what: bouton.what,
    need: bouton.need,
    who: bouton.who,
  };
}

module.exports = {
  BOUTONS,
  normaliserRole,
  boutonsPourRole,
  boutonAutorise,
  boutonsRestants,
  boutonPublic,
};
