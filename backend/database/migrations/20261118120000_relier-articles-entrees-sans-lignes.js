'use strict';

/**
 * Réparation : articles d'entrées jamais reliés à leur pièce.
 *
 * Constat : certaines entrées en attente (ENT-2026-004, -006, -009, -011)
 * n'ont AUCUNE ligne dans `entree_lignes_entree_lnk`, alors que leur journal
 * de mouvements (`mouvements`, action « Entrée créée ») porte encore la
 * désignation et la quantité des articles reçus. Sans lignes, l'écran
 * « Contrôle physique des articles » du magasinier n'a rien à contrôler et la
 * pièce reste définitivement dans « À traiter ».
 *
 * Cette migration relie ces données PERDUES depuis le journal : elle ne crée
 * rien à partir de rien. Elle est idempotente (une entrée qui a déjà une ligne
 * est ignorée) et ne touche qu'aux entrées encore en attente de contrôle.
 */

const crypto = require('crypto');

/** documentId au format attendu par Strapi 5 : identifiant aléatoire unique. */
function nouvelIdentifiant() {
  return crypto
    .randomBytes(24)
    .toString('base64')
    .replace(/[^a-zA-Z0-9]/g, '')
    .slice(0, 24);
}

module.exports = {
  async up(knex) {
    const tables = [
      'entrees',
      'mouvements',
      'materials',
      'entree_lignes',
      'entree_lignes_entree_lnk',
      'entree_lignes_materiel_lnk',
    ];
    for (const table of tables) {
      if (!(await knex.schema.hasTable(table))) return;
    }

    const entrees = await knex('entrees')
      .select('id', 'reference', 'total')
      .whereIn('statut', ['en_attente', 'verifiee']);

    for (const entree of entrees) {
      const dejaLiee = await knex('entree_lignes_entree_lnk')
        .where({ entree_id: entree.id })
        .first();
      if (dejaLiee) continue;

      const mouvement = await knex('mouvements')
        .where({ reference: entree.reference, action: 'Entrée créée' })
        .orderBy('id', 'asc')
        .first();
      if (!mouvement) continue;

      const designation = String(mouvement.materiel || '').trim();
      if (!designation || designation === '—') continue;

      const quantite =
        Number(mouvement.quantite) > 0 ? Number(mouvement.quantite) : 1;
      const material = await knex('materials')
        .whereRaw('lower(trim(designation)) = lower(?)', [designation])
        .first();

      const totalEntree = Number(entree.total) || 0;
      let prix = Number(material && material.valeur_unitaire) || 0;
      if (!prix && totalEntree > 0) {
        prix = Math.round((totalEntree / quantite) * 100) / 100;
      }
      // Aucun prix connu : on ne fabrique pas de montant (le contrôle refuse
      // les articles à prix nul).
      if (!prix) continue;

      const montant = Math.round(quantite * prix * 100) / 100;
      const maintenant = Date.now();
      const documentId = nouvelIdentifiant();

      await knex('entree_lignes').insert({
        document_id: documentId,
        numero_ordre: 1,
        designation,
        unite: 'unité',
        quantite,
        valeur_unitaire: prix,
        montant,
        created_at: maintenant,
        updated_at: maintenant,
        published_at: maintenant,
      });

      const ligne = await knex('entree_lignes')
        .where({ document_id: documentId })
        .first();
      if (!ligne) continue;

      await knex('entree_lignes_entree_lnk').insert({
        entree_ligne_id: ligne.id,
        entree_id: entree.id,
        entree_ligne_ord: 1,
      });

      if (material) {
        await knex('entree_lignes_materiel_lnk').insert({
          entree_ligne_id: ligne.id,
          material_id: material.id,
          entree_ligne_ord: 1,
        });
      }

      if (totalEntree !== montant) {
        await knex('entrees')
          .where({ id: entree.id })
          .update({ total: montant, updated_at: maintenant });
      }
    }
  },

  // Réparation de données : un retour arrière effacerait des articles
  // désormais visibles et contrôlables. Aucune suppression automatique.
  async down() {},
};
