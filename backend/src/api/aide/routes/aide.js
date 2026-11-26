'use strict';

/**
 * Routes de la visite guidée.
 * Aucune n'est publique : le jeton Strapi est obligatoire.
 */

module.exports = {
  routes: [
    {
      method: 'GET',
      path: '/aide/restante',
      handler: 'aide.restante',
    },
    {
      method: 'POST',
      path: '/aide/vu',
      handler: 'aide.vu',
    },
    {
      method: 'POST',
      path: '/aide/auto-vue',
      handler: 'aide.autoVue',
    },
    {
      method: 'POST',
      path: '/aide/reinitialiser',
      handler: 'aide.reinitialiser',
    },
  ],
};
