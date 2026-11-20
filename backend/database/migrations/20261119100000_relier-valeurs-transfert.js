'use strict';

/**
 * Reprise : nomenclature et valeur unitaire des transferts DÉJÀ enregistrés.
 *
 * Les transferts ne stockaient que la désignation et une référence libre du
 * matériel. Le mini-journal affichait donc « — » en nomenclature et aucun
 * montant. Cette migration relie chaque transfert au matériel réellement
 * enregistré en base :
 *   1) par la référence de la ligne d'entrée, sinon par sa désignation ;
 *   2) à défaut de ligne d'entrée, par la fiche matériel de même désignation.
 *
 * Elle ne remplit que les valeurs manquantes (idempotente) et ne touche pas
 * aux transferts qui portent déjà une nomenclature et une valeur unitaire.
 */

function normaliser(valeur) {
  return String(valeur || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

function nombrePositif(valeur) {
  const nombre = Number(valeur);
  return Number.isFinite(nombre) && nombre > 0 ? nombre : 0;
}

module.exports = {
  async up(knex) {
    const tables = [
      'transferts',
      'entree_lignes',
      'entree_lignes_materiel_lnk',
      'materials',
    ];
    for (const table of tables) {
      if (!(await knex.schema.hasTable(table))) return;
    }
    // Colonnes ajoutées par le schéma du content-type transfert.
    if (!(await knex.schema.hasColumn('transferts', 'nomenclature'))) return;
    if (!(await knex.schema.hasColumn('transferts', 'valeur_unitaire'))) return;

    const transferts = await knex('transferts').select(
      'id',
      'materiel',
      'materiel_reference',
      'nomenclature',
      'valeur_unitaire'
    );
    if (transferts.length === 0) return;

    const lignes = await knex('entree_lignes')
      .leftJoin(
        'entree_lignes_materiel_lnk as lien',
        'entree_lignes.id',
        'lien.entree_ligne_id'
      )
      .leftJoin('materials as fiche', 'lien.material_id', 'fiche.id')
      .select(
        'entree_lignes.id as id',
        'entree_lignes.reference as reference',
        'entree_lignes.designation as designation',
        'entree_lignes.nomenclature as ligne_nomenclature',
        'entree_lignes.valeur_unitaire as ligne_valeur',
        'fiche.nomenclature as fiche_nomenclature',
        'fiche.valeur_unitaire as fiche_valeur'
      )
      .orderBy('entree_lignes.id', 'asc');

    const parReference = new Map();
    const parDesignation = new Map();
    for (const ligne of lignes) {
      const valeurs = {
        nomenclature:
          String(ligne.ligne_nomenclature || ligne.fiche_nomenclature || '').trim(),
        valeur:
          nombrePositif(ligne.ligne_valeur) || nombrePositif(ligne.fiche_valeur),
      };
      if (!valeurs.nomenclature && !valeurs.valeur) continue;
      const reference = normaliser(ligne.reference);
      const designation = normaliser(ligne.designation);
      if (reference) parReference.set(reference, valeurs);
      if (designation) parDesignation.set(designation, valeurs);
    }

    const materiaux = await knex('materials').select(
      'designation',
      'nomenclature',
      'valeur_unitaire'
    );
    const parFiche = new Map();
    for (const materiau of materiaux) {
      const designation = normaliser(materiau.designation);
      if (!designation) continue;
      parFiche.set(designation, {
        nomenclature: String(materiau.nomenclature || '').trim(),
        valeur: nombrePositif(materiau.valeur_unitaire),
      });
    }

    for (const transfert of transferts) {
      const dejaNomenclature = String(transfert.nomenclature || '').trim();
      const dejaValeur = nombrePositif(transfert.valeur_unitaire);
      if (dejaNomenclature && dejaValeur) continue;

      const reference = normaliser(transfert.materiel_reference);
      const designation = normaliser(transfert.materiel);
      const ligne =
        (reference && parReference.get(reference)) ||
        (designation && parDesignation.get(designation)) ||
        null;
      const fiche = designation ? parFiche.get(designation) : null;

      // La ligne d'entrée et la fiche matériel sont complémentaires : l'une
      // peut porter la nomenclature, l'autre la valeur unitaire.
      const nomenclature =
        dejaNomenclature ||
        (ligne && ligne.nomenclature) ||
        (fiche && fiche.nomenclature) ||
        null;
      const valeurUnitaire =
        dejaValeur ||
        (ligne && ligne.valeur) ||
        (fiche && fiche.valeur) ||
        null;
      if (!nomenclature && !valeurUnitaire) continue;

      await knex('transferts')
        .where({ id: transfert.id })
        .update({
          nomenclature,
          valeur_unitaire: valeurUnitaire,
          updated_at: Date.now(),
        });
    }
  },

  // Reprise de données : aucun retour arrière automatique (les valeurs
  // proviennent du matériel réel et restent utiles au registre).
  async down() {},
};
