'use strict';

/**
 * direction router
 *
 * Routes explicites :
 * - find / findOne : lecture authentifiée de l'organigramme (populate conservé) ;
 * - createDirection : création réservée à l'admin (vérifiée dans le
 *   contrôleur), avec écriture publiée en base.
 *
 * On ne réutilise pas `createCoreRouter` ici : son getter `routes` évalue le
 * content-type au chargement du module, avant l'initialisation de Strapi.
 */

module.exports = {
  routes: [
    {
      method: 'GET',
      path: '/directions',
      handler: 'direction.find',
    },
    {
      method: 'GET',
      path: '/directions/:id',
      handler: 'direction.findOne',
    },
    {
      method: 'POST',
      path: '/directions/create-direction',
      handler: 'direction.createDirection',
      // Authentification par défaut (true) : le contrôleur vérifie en plus
      // que la session porte bien le rôle admin.
    },
    {
      method: 'PUT',
      path: '/directions/:id/update-direction',
      handler: 'direction.updateDirection',
    },
  ],
};
