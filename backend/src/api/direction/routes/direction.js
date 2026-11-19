'use strict';

/**
 * direction router
 *
 * Routes explicites :
 * - find / findOne : lecture publique de l'organigramme ;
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
      config: { auth: false },
    },
    {
      method: 'GET',
      path: '/directions/:id',
      handler: 'direction.findOne',
      config: { auth: false },
    },
    {
      method: 'POST',
      path: '/directions/create-direction',
      handler: 'direction.createDirection',
      // Authentification par défaut (true) : le contrôleur vérifie en plus
      // que la session porte bien le rôle admin.
    },
  ],
};
