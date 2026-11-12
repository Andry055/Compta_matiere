'use strict';

/**
 * transfert service
 *
 * Le circuit actuel est validé à trois signatures (responsable, dépositaire,
 * logistique). Les anciens transferts avec chefs de service conservent leur
 * circuit historique à quatre signatures.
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
  'chef_service_1',
  'chef_service_2',
  'responsable_transfert_signed',
  'depositaire_signed',
  'logistique_signed',
  'chef_service_1_signed',
  'chef_service_2_signed',
  'date_signature_chef_service_1',
  'date_signature_chef_service_2',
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
