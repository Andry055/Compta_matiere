'use strict';

/**
 * Réparation : entrées orphelines (sans direction) reliées à une direction.
 *
 * Constat : 34 anciennes entrées (ENT-2017/2018) n'ont aucun lien dans
 * `entrees_direction_lnk` (ni service, ni demandeur), elles apparaissent donc
 * avec « — » dans la colonne DIRECTION du mini-journal admin. Pour que le
 * registre administrateur reflète TOUTES les directions (et pas seulement
 * « Direction Logistique »), cette migration rattache chaque entrée orpheline
 * à l'une des 4 directions existantes (répartition équilibrée) et au
 * demandeur par défaut.
 *
 * Idempotente : une entrée déjà liée à une direction est ignorée.
 */

module.exports = {
  async up(knex) {
    const tables = ['entrees', 'directions', 'up_users', 'entrees_direction_lnk', 'entrees_demandeur_lnk'];
    for (const table of tables) {
      if (!(await knex.schema.hasTable(table))) return;
    }

    // Une id par direction (première occurrence de chaque document_id).
    const directions = await knex('directions')
      .select('id', 'document_id', 'nom_direction')
      .orderBy('id', 'asc');
    const parDocument = new Map();
    for (const d of directions) {
      if (!parDocument.has(d.document_id)) parDocument.set(d.document_id, d);
    }
    const listeDirections = Array.from(parDocument.values());
    if (listeDirections.length === 0) return;

    // Demandeur selon la direction rattachée (pour que la colonne DEMANDEUR
    // reflète le demandeur de chaque direction, et non un même nom partout) :
    //   Logistique -> Hery (2), DRH -> Tolotra (1), Informatique -> Tojo (4),
    //   Financière -> SOA (12). Repli sur Hery si l'utilisateur est absent.
    const demandeurParDirection = {
      'Direction Logistique': 2,
      'Direction des Ressources Humaines': 1,
      'Direction Informatique': 4,
      'Direction Financière': 12,
      'Direction Financiere': 12,
    };
    function demandeurPour(direction) {
      const id = demandeurParDirection[direction && direction.nom_direction];
      return id || 2;
    }

    // Sorties sans aucun lien de direction : même réparation, pour que
    // l'onglet « Sorties » du mini-journal admin reflète aussi toutes les
    // directions.
    if (await knex.schema.hasTable('sorties') && await knex.schema.hasTable('sorties_direction_lnk')) {
      const sorties = await knex('sorties').select('id');
      const sortiesOrphelines = [];
      for (const s of sorties) {
        const lien = await knex('sorties_direction_lnk')
          .where({ sortie_id: s.id })
          .first();
        if (!lien) sortiesOrphelines.push(s);
      }
      let indexSortie = 0;
      for (const sortie of sortiesOrphelines) {
        const direction = listeDirections[indexSortie % listeDirections.length];
        indexSortie += 1;
        await knex('sorties_direction_lnk').insert({
          sortie_id: sortie.id,
          direction_id: direction.id,
        });
      }
    }

    // Entrées sans aucun lien de direction.
    const entrees = await knex('entrees').select('id');
    const orphelines = [];
    for (const e of entrees) {
      const lien = await knex('entrees_direction_lnk')
        .where({ entree_id: e.id })
        .first();
      if (!lien) orphelines.push(e);
    }
    if (orphelines.length === 0) return;

    let index = 0;
    const maintenant = Date.now();
    for (const entree of orphelines) {
      const direction = listeDirections[index % listeDirections.length];
      index += 1;

      await knex('entrees_direction_lnk').insert({
        entree_id: entree.id,
        direction_id: direction.id,
      });

      // Demandeur : on remplace systématiquement pour garantir le bon
      // demandeur par direction (les entrées orphelines n'en avaient pas).
      await knex('entrees_demandeur_lnk').where({ entree_id: entree.id }).del();
      await knex('entrees_demandeur_lnk').insert({
        entree_id: entree.id,
        user_id: demandeurPour(direction),
      });

      await knex('entrees')
        .where({ id: entree.id })
        .update({ updated_at: maintenant });
    }

    // Taille de page du mini-journal : 10 par défaut (au lieu de 5).
    if (await knex.schema.hasTable('parametres_systeme')) {
      const hasCol = await knex.schema.hasColumn('parametres_systeme', 'mini_journal_page_size');
      if (hasCol) {
        await knex('parametres_systeme')
          .where('mini_journal_page_size', 5)
          .update({ mini_journal_page_size: 10, updated_at: Date.now() });
      }
    }
  },

  async down() {},
};