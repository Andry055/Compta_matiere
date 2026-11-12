'use strict';

const SIGNATURES = {
  responsable_transfert: {
    flag: 'responsable_transfert_signed',
    dateField: 'date_signature_responsable_transfert',
  },
  depositaire: {
    flag: 'depositaire_signed',
    dateField: 'date_signature_depositaire',
  },
  logistique: {
    flag: 'logistique_signed',
    dateField: 'date_signature_logistique',
  },
  chef_service_1: {
    flag: 'chef_service_1_signed',
    dateField: 'date_signature_chef_service_1',
  },
  chef_service_2: {
    flag: 'chef_service_2_signed',
    dateField: 'date_signature_chef_service_2',
  },
};

const NOUVEAU_CIRCUIT = ['responsable_transfert', 'depositaire', 'logistique'];
const ANCIEN_CIRCUIT = [
  'responsable_transfert',
  'depositaire',
  'chef_service_1',
  'chef_service_2',
];

function circuitTransfert(transfert = {}) {
  const ancienCircuit =
    !!transfert.chef_service_1 ||
    !!transfert.chef_service_2 ||
    transfert.chef_service_1_signed === true ||
    transfert.chef_service_2_signed === true ||
    !!transfert.date_signature_chef_service_1 ||
    !!transfert.date_signature_chef_service_2;

  return ancienCircuit ? ANCIEN_CIRCUIT : NOUVEAU_CIRCUIT;
}

function appliquerRegleSignature(data, existing) {
  const merged = { ...(existing || {}), ...data };

  Object.values(SIGNATURES).forEach(({ flag, dateField }) => {
    if (data[flag] === true && !(existing && existing[flag] === true)) {
      data[dateField] = new Date().toISOString();
    }
  });

  const circuit = circuitTransfert(merged);
  const signaturesCompletes = circuit.every(
    (role) => merged[SIGNATURES[role].flag] === true
  );
  if (signaturesCompletes) {
    data.statut = 'validee';
  } else if (merged.statut === 'validee') {
    data.statut = 'en_attente';
  }
}

module.exports = { circuitTransfert, appliquerRegleSignature };
