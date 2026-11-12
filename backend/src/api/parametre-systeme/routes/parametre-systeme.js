'use strict';

/**
 * parametre-systeme router
 *
 * Seules la lecture et la mise à jour sont exposées : pas de suppression des
 * paramètres système (le contenu doit toujours exister).
 */

const { createCoreRouter } = require('@strapi/strapi').factories;

module.exports = createCoreRouter('api::parametre-systeme.parametre-systeme', {
  only: ['find', 'update'],
});
