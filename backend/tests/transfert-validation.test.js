'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  appliquerRegleSignature,
  circuitTransfert,
} = require('../src/api/transfert/utils/signatureRule');

test('un nouveau transfert ne passe à validée qu’après les trois signatures', () => {
  const existing = {
    statut: 'en_attente',
    responsable_transfert_signed: true,
    depositaire_signed: true,
    logistique_signed: false,
  };
  const data = { logistique_signed: true };

  appliquerRegleSignature(data, existing);

  assert.equal(data.statut, 'validee');
  assert.ok(data.date_signature_logistique);
  assert.deepEqual(circuitTransfert(existing), [
    'responsable_transfert',
    'depositaire',
    'logistique',
  ]);
});

test('un transfert partiellement signé ne peut pas être marqué validé', () => {
  const data = { statut: 'validee' };

  appliquerRegleSignature(data, {
    statut: 'en_attente',
    responsable_transfert_signed: true,
    depositaire_signed: true,
    logistique_signed: false,
  });

  assert.equal(data.statut, 'en_attente');
});

test('un transfert incomplet redescend à en_attente', () => {
  const data = { logistique_signed: false };

  appliquerRegleSignature(data, {
    statut: 'validee',
    responsable_transfert_signed: true,
    depositaire_signed: true,
    logistique_signed: true,
  });

  assert.equal(data.statut, 'en_attente');
});
