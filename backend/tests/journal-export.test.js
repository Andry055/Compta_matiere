'use strict';

/**
 * Tests de l'export serveur du Journal comptable (module pur, sans Strapi).
 *
 * Vérifie :
 *   - la projection entrées/sorties en lignes de registre (dates de validation,
 *     pièces, montants, désignations) ;
 *   - le tri et la numérotation `AAAA-000N` ;
 *   - les filtres de l'écran (sens, origine, période, recherche) ;
 *   - la génération réelle des fichiers PDF et XLSX (signatures de format).
 */

const test = require('node:test');
const assert = require('node:assert');
const journal = require('../src/api/rapport/services/journal-export');

/* ─────────────────────────── Fabriques de données ─────────────────────────── */

function entreeValidee({
  id = 1,
  reference = 'ENT-2026-0001',
  dateEntree = '2026-01-10',
  statut = 'validee',
  fournisseur = 'Bureautique SARL',
  bonLivraison = 'BL-2026-001',
  signatures = {},
  lignes = [],
} = {}) {
  return {
    id,
    documentId: `doc-entree-${id}`,
    reference,
    date_entree: dateEntree,
    statut,
    fournisseur: { nom: fournisseur },
    bon_livraison: bonLivraison,
    date_signature_depositaire: signatures.depositaire || null,
    date_signature_chef_service_1: signatures.chef1 || null,
    date_signature_chef_service_2: signatures.chef2 || null,
    lignes,
  };
}

function ligneEntree({
  designation = 'Onduleur APC 1500VA',
  nomenclature = 'INFO-001',
  quantite = 2,
  pu = 1250000,
  montant = 2500000,
  piece = null,
  espece = 'Informatique',
} = {}) {
  return {
    designation,
    nomenclature,
    quantite,
    valeur_unitaire: pu,
    montant,
    piece_justificative: piece,
    espece,
  };
}

function sortieValidee({
  id = 1,
  reference = 'SORT-2026-0001',
  dateSortie = '2026-03-01',
  statut = 'sortie_effectuee',
  demandeur = { prenom: 'Hery', nom: 'Rakotomalala' },
  justificatif = 'DEM-2026-011',
  lignes = [],
} = {}) {
  return {
    id,
    documentId: `doc-sortie-${id}`,
    reference,
    date_sortie: dateSortie,
    date_signature_logistique: '2026-03-02T09:30:00.000Z',
    statut,
    beneficiaire: 'Service informatique',
    justificatif,
    demande: { demandeur },
    lignes,
  };
}

function ligneSortie({
  designation = 'Borne WiFi Ubiquiti UniFi',
  quantite = 5,
  pu = 1600000,
  montant = 8000000,
} = {}) {
  return {
    designation,
    quantite,
    valeur_unitaire: pu,
    montant,
    materiel: { designation },
  };
}

/* ────────────────────────────── Registre ────────────────────────────────── */

test('une entrée validée produit une ligne de registre par ligne matérielle', () => {
  const lignes = journal.construireRegistre({
    entrees: [
      entreeValidee({
        signatures: {
          depositaire: '2026-01-12T08:00:00.000Z',
          chef1: '2026-01-13T08:00:00.000Z',
          chef2: '2026-01-14T08:00:00.000Z',
        },
        lignes: [ligneEntree(), ligneEntree({ designation: 'Câble réseau', montant: 50000 })],
      }),
    ],
    sorties: [],
  });

  assert.equal(lignes.length, 2);
  assert.equal(lignes[0].sens, 'Entrée');
  assert.equal(lignes[0].fournisseur, 'Bureautique SARL');
  assert.equal(lignes[0].pieceJustificative, 'BL-2026-001');
  assert.equal(lignes[0].montant, 2500000);
  // La date de validation est la 3ᵉ signature (la plus récente).
  assert.equal(lignes[0].dateValidation, '2026-01-14T08:00:00.000Z');
  assert.match(lignes[0].numeroOrdre, /^2026-\d{4}$/);
});

test('les entrées non validées et les sorties non comptabilisées sont exclues', () => {
  const lignes = journal.construireRegistre({
    entrees: [
      entreeValidee({ id: 1, statut: 'en_attente', lignes: [ligneEntree()] }),
      entreeValidee({ id: 2, statut: 'validee', lignes: [ligneEntree()] }),
    ],
    sorties: [
      sortieValidee({ id: 1, statut: 'en_attente', lignes: [ligneSortie()] }),
    ],
  });

  assert.equal(lignes.length, 1);
  assert.equal(lignes[0].sens, 'Entrée');
});

test('une sortie validée par le chef logistique est inscrite avec sa demande', () => {
  const lignes = journal.construireRegistre({
    entrees: [],
    sorties: [sortieValidee({ lignes: [ligneSortie()] })],
  });

  assert.equal(lignes.length, 1);
  assert.equal(lignes[0].sens, 'Sortie');
  assert.equal(lignes[0].designation, 'Borne WiFi Ubiquiti UniFi');
  assert.equal(lignes[0].quantite, 5);
  assert.equal(lignes[0].montant, 8000000);
  assert.equal(lignes[0].fournisseur, 'Hery Rakotomalala');
  assert.equal(lignes[0].pieceJustificative, 'DEM-2026-011');
  assert.equal(lignes[0].dateValidation, '2026-03-02T09:30:00.000Z');
});

test('le registre est trié par date de validation décroissante et numéroté', () => {
  const lignes = journal.construireRegistre({
    entrees: [
      entreeValidee({
        id: 1,
        reference: 'ENT-2026-0001',
        signatures: { depositaire: '2026-01-05T10:00:00.000Z' },
        lignes: [ligneEntree()],
      }),
    ],
    sorties: [
      sortieValidee({ id: 1, reference: 'SORT-2026-0001', lignes: [ligneSortie()] }),
    ],
  });

  assert.equal(lignes[0].reference, 'SORT-2026-0001');
  assert.equal(lignes[0].numeroOrdre, '2026-0001');
  assert.equal(lignes[1].reference, 'ENT-2026-0001');
  assert.equal(lignes[1].numeroOrdre, '2026-0002');
});

/* ────────────────────────────── Filtres ─────────────────────────────────── */

test('les filtres de l’écran s’appliquent au registre serveur', () => {
  const lignes = journal.construireRegistre({
    entrees: [
      entreeValidee({
        id: 1,
        signatures: { depositaire: '2026-01-05T10:00:00.000Z' },
        lignes: [ligneEntree({ designation: 'Onduleur APC' })],
      }),
    ],
    sorties: [sortieValidee({ lignes: [ligneSortie()] })],
  });

  assert.equal(journal.filtrerLignes(lignes, { sens: 'Sortie' }).length, 1);
  assert.equal(journal.filtrerLignes(lignes, { sens: 'Entrée' }).length, 1);
  assert.equal(journal.filtrerLignes(lignes, { q: 'borne' }).length, 1);
  assert.equal(journal.filtrerLignes(lignes, { origine: 'entreprise' }).length, 1);
  assert.equal(
    journal.filtrerLignes(lignes, { dateDebut: '2026-02-01', dateFin: '2026-12-31' })
      .length,
    1
  );
  assert.equal(journal.filtrerLignes(lignes, { sens: 'tout' }).length, 2);
});

/* ─────────────────────────── Fichiers générés ───────────────────────────── */

function jeuDeTest() {
  return journal.construireRegistre({
    entrees: [
      entreeValidee({
        id: 1,
        signatures: {
          depositaire: '2026-11-10T08:00:00.000Z',
          chef1: '2026-11-10T09:00:00.000Z',
          chef2: '2026-11-13T09:00:00.000Z',
        },
        lignes: [ligneEntree()],
      }),
    ],
    sorties: [sortieValidee({ lignes: [ligneSortie()] })],
  });
}

test('le PDF est un vrai document PDF avec le registre', async () => {
  const lignes = jeuDeTest();
  const buffer = await journal.genererPdf(lignes, { nombreLignes: lignes.length });

  assert.ok(Buffer.isBuffer(buffer));
  assert.equal(buffer.subarray(0, 5).toString('latin1'), '%PDF-');
  assert.ok(buffer.length > 2000, 'le PDF doit contenir une page avec le tableau');
});

test('le classeur Excel est un vrai .xlsx avec les lignes et le total', async () => {
  const ExcelJS = require('exceljs');
  const lignes = jeuDeTest();
  const buffer = await journal.genererXlsx(lignes, { nombreLignes: lignes.length });

  assert.ok(Buffer.isBuffer(buffer));
  // Signature ZIP d’un classeur OpenXML.
  assert.equal(buffer.subarray(0, 2).toString('latin1'), 'PK');

  const classeur = new ExcelJS.Workbook();
  await classeur.xlsx.load(buffer);
  const feuille = classeur.getWorksheet('Journal comptable');
  assert.ok(feuille);
  assert.equal(feuille.getCell('A2').value, 'JOURNAL DE COMPTABILITÉ MATIÈRE');
  assert.equal(feuille.getCell('A6').value, 'N° écriture');
  assert.equal(feuille.getCell('C7').value, lignes[0].designation);
  assert.equal(feuille.getCell('A9').value, 'TOTAL');
});
