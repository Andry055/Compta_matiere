'use strict';

/**
 * Règles du changement de mot de passe (première connexion et usage courant).
 *
 * Règles demandées : 8 caractères minimum, nouveau mot de passe différent de
 * l'ancien, confirmation identique. Messages courts, en français.
 */

const LONGUEUR_MINIMALE = 8;

/**
 * Valide une demande de changement.
 * @returns {{ ok: true } | { ok: false, message: string }}
 */
function validerChangementMotDePasse({
  ancien,
  nouveau,
  confirmation,
  longueurMinimale = LONGUEUR_MINIMALE,
} = {}) {
  const ancienTexte = String(ancien || '');
  const nouveauTexte = String(nouveau || '');
  const confirmationTexte =
    confirmation === undefined || confirmation === null
      ? null
      : String(confirmation);

  if (ancienTexte.length === 0) {
    return { ok: false, message: 'Le mot de passe actuel est obligatoire.' };
  }
  if (nouveauTexte.length < longueurMinimale) {
    return {
      ok: false,
      message: `Le nouveau mot de passe doit comporter au moins ${longueurMinimale} caractères.`,
    };
  }
  if (confirmationTexte !== null && confirmationTexte !== nouveauTexte) {
    return { ok: false, message: 'Les mots de passe ne correspondent pas.' };
  }
  if (nouveauTexte === ancienTexte) {
    return {
      ok: false,
      message: "Le nouveau mot de passe doit être différent de l'actuel.",
    };
  }
  return { ok: true };
}

module.exports = {
  LONGUEUR_MINIMALE,
  validerChangementMotDePasse,
};
