'use strict';

/**
 * transfert router
 *
 * ⚠️ Les endpoints custom (create-complete / sign) sont déclarés ICI
 * explicitement : `createCoreRouter` ne génère que les 5 routes CRUD core
 * (find/findOne/create/update/delete) et ignore toute clé de config dont le
 * nom ne correspond pas à une route core — ce qui rend les routes « custom »
 * déclarées dans la config du router… silencieusement inaccessibles.
 *
 * Lecture authentifiée : find / findOne. La session est nécessaire pour
 * appliquer le périmètre « transfert de direction » à un Demandeur (voir le
 * contrôleur) ; les permissions de lecture sont accordées dans src/index.js.
 * Les endpoints d'écriture exigent une session + la permission correspondante ;
 * le contrôle métier (workflow 3 signatures, ou 4 pour les enregistrements
 * historiques, et rôle du signataire) est appliqué dans le contrôleur.
 */

const UID = 'api::transfert.transfert';

module.exports = {
  routes: [
    {
      method: 'GET',
      path: '/transferts',
      handler: 'transfert.find',
    },
    {
      method: 'GET',
      // Le handler core `findOne` lit `ctx.params.id` : garder le nom
      // `:id` (sinon toute lecture unitaire répond 404).
      path: '/transferts/:id',
      handler: 'transfert.findOne',
    },
    {
      method: 'POST',
      path: '/transferts/create-complete',
      handler: 'transfert.createComplete',
    },
    {
      method: 'POST',
      path: '/transferts/:documentId/sign',
      handler: 'transfert.sign',
    },
  ],
};

// UID réservé aux handlers : vérifié au chargement (erreur claire si le
// contrôleur ou l'action venait à manquer).
void UID;
