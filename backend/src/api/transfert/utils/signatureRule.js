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
};

const CIRCUIT = ['responsable_transfert', 'depositaire', 'logistique'];

function circuitTransfert() {
  return CIRCUIT;
}

function appliquerRegleSignature(data, existing) {
  const merged = { ...(existing || {}), ...data };

  Object.values(SIGNATURES).forEach(({ flag, dateField }) => {
    if (data[flag] === true && !(existing && existing[flag] === true)) {
      data[dateField] = new Date().toISOString();
    }
  });

  const signaturesCompletes = CIRCUIT.every(
    (role) => merged[SIGNATURES[role].flag] === true
  );
  if (signaturesCompletes) {
    data.statut = 'validee';
  } else if (merged.statut === 'validee') {
    data.statut = 'en_attente';
  }
}

module.exports = { circuitTransfert, appliquerRegleSignature };
