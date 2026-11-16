'use strict';

/**
 * transfert service
 *
 * Le circuit est validé à trois signatures (responsable, dépositaire,
 * logistique). Les anciens rôles de validation intermédiaire ont
 * été supprimés.
 *
 * NB : la création passe par le contrôleur `createComplete` (jamais par un
 * create nu) : les drapeaux de signature y sont toujours initialisés à
 * false — impossible de fabriquer un transfert déjà validée.
 */

const { createCoreService } = require('@strapi/strapi').factories;
const { appliquerRegleSignature } = require('../utils/signatureRule');

const TRANSFERT_UID = 'api::transfert.transfert';
const SIGNATURE_FIELDS = [
  'statut',
  'responsable_transfert',
  'depositaire',
  'logistique',
  'responsable_transfert_signed',
  'depositaire_signed',
  'logistique_signed',
];

module.exports = createCoreService(TRANSFERT_UID, ({ strapi }) => ({
  async create(params) {
    const data = params.data || {};
    appliquerRegleSignature(data, null);
    return super.create({ ...params, data });
  },

  async update(params) {
    const { documentId, data } = params;
    let existing = null;
    if (documentId) {
      existing = await strapi.documents(TRANSFERT_UID).findOne({
        documentId,
        fields: SIGNATURE_FIELDS,
      });
    }
    if (data) appliquerRegleSignature(data, existing);
    return super.update(params);
  },
}));
