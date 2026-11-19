'use strict';

/**
 * Export officiel du Journal de comptabilité matière (PDF et Excel).
 *
 * La source est TOUJOURS la base : le contrôleur lit les entrées validées et
 * les sorties comptabilisées via Strapi, puis ce module projette les
 * enregistrements en lignes de registre et produit le fichier. Aucun fichier
 * n'est généré à partir d'une copie locale du navigateur.
 *
 * Règles de comptabilisation (identiques à l'écran Journal) :
 *   - entrée : statut `validee` (3 signatures) ; une ligne de registre par
 *     ligne d'entrée ;
 *   - sortie : statut `validee` ou `sortie_effectuee` ; une ligne de registre
 *     par ordre de sortie ;
 *   - date de validation : dernière signature de l'entrée, sinon date d'entrée ;
 *     pour une sortie, signature du chef logistique (3ᵉ signature), sinon
 *     date de remise, sinon date de sortie ;
 *   - tri : date de validation décroissante puis référence ;
 *   - numéro d'écriture : `AAAA-000N`, attribué après tri.
 *
 * Le module est volontairement testable sans Strapi : `construireRegistre`,
 * `filtrerLignes` et les deux générateurs ne dépendent que de leurs arguments.
 */

const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');

const STATUTS_ENTREE = ['validee'];
const STATUTS_SORTIE = ['validee', 'sortie_effectuee'];

const TITRE = 'JOURNAL DE COMPTABILITÉ MATIÈRE';
const MINISTERE =
  'MINISTÈRE DU TRAVAIL, DE L’EMPLOI ET DE LA FONCTION PUBLIQUE';

// ---------------------------------------------------------------------------
// Utilitaires
// ---------------------------------------------------------------------------

function texte(valeur) {
  if (valeur == null) return '';
  return String(valeur).trim();
}

function nombre(valeur) {
  const n = Number(valeur);
  return Number.isFinite(n) ? n : 0;
}

/** Montant en Ariary, séparateurs français (« 2 500 000 Ar »). */
function montantFr(valeur) {
  const n = nombre(valeur);
  return `${n.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} Ar`;
}

/** Date lisible (jj/mm/aaaa) depuis une date ou un horodatage ISO. */
function dateFr(valeur) {
  const brut = texte(valeur);
  if (!brut) return '—';
  const match = brut.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) return `${match[3]}/${match[2]}/${match[1]}`;
  const date = new Date(brut);
  if (Number.isNaN(date.getTime())) return brut;
  return date.toLocaleDateString('fr-FR');
}

/** jsPDF/PDFKit encode en WinAnsi : on neutralise les caractères exotiques. */
function textePdf(valeur) {
  return texte(valeur)
    .replace(/[\u202f\u00a0]/g, ' ')
    .replace(/[→↓↑⇐⇒]/g, '-')
    .replace(/[✓✔]/g, 'OK')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");
}

// ---------------------------------------------------------------------------
// Projection des écritures en lignes de registre
// ---------------------------------------------------------------------------

function dateValidationEntree(entree) {
  const dates = [
    entree.date_signature_depositaire,
    entree.date_signature_chef_service_1,
    entree.date_signature_chef_service_2,
  ]
    .map(texte)
    .filter(Boolean);
  if (dates.length === 0) return texte(entree.date_entree);
  return dates.reduce((plusRecente, d) => (d > plusRecente ? d : plusRecente), dates[0]);
}

function nomFournisseur(entree) {
  const f = entree.fournisseur || {};
  return (
    texte(f.nom) ||
    texte(f.raison_sociale) ||
    texte(f.designation) ||
    texte(entree.adresse_fournisseur) ||
    '—'
  );
}

function origineEntree(entree) {
  const f = nomFournisseur(entree).toLowerCase();
  if (f.includes('don')) return 'donation';
  if (f.includes('retour')) return 'retour';
  if (f.includes('transfert')) return 'transfert';
  return 'fournisseur';
}

function pieceJustificativeEntree(entree) {
  return texte(entree.bon_livraison) || null;
}

/** Une entrée validée → une ligne de registre par ligne de matériel. */
function lignesDepuisEntree(entree) {
  const dateValidation = dateValidationEntree(entree);
  const fournisseur = nomFournisseur(entree);
  const origine = origineEntree(entree);
  const lignes = Array.isArray(entree.lignes) ? entree.lignes : [];

  if (lignes.length === 0) {
    return [
      {
        id: `${entree.documentId || entree.id}-1`,
        reference: texte(entree.reference) || `ENT-${entree.id}`,
        dateValidation,
        fournisseur,
        pieceJustificative: pieceJustificativeEntree(entree),
        quantite: 0,
        designation: texte(entree.observations) || '—',
        numeroNomenclature: '',
        prixUnitaire: 0,
        montant: nombre(entree.total),
        espece: '—',
        sens: 'Entrée',
        origine,
      },
    ];
  }

  return lignes.map((ligne, index) => ({
    id: `${entree.documentId || entree.id}-${index + 1}`,
    reference: texte(entree.reference) || `ENT-${entree.id}`,
    dateValidation,
    fournisseur,
    pieceJustificative:
      texte(ligne.piece_justificative) || pieceJustificativeEntree(entree),
    quantite: nombre(ligne.quantite),
    designation: texte(ligne.designation) || '—',
    numeroNomenclature: texte(ligne.nomenclature),
    prixUnitaire: nombre(ligne.valeur_unitaire),
    montant: nombre(ligne.montant),
    espece: texte(ligne.espece) || '—',
    sens: 'Entrée',
    origine,
  }));
}

/** Une sortie comptabilisée → une ligne de registre (ordre de sortie entier). */
function lignesDepuisSortie(sortie) {
  const lignes = Array.isArray(sortie.lignes) ? sortie.lignes : [];
  const designations = Array.from(
    new Set(
      lignes
        .map((l) =>
          texte(l.designation || (l.materiel && l.materiel.designation))
        )
        .filter(Boolean)
    )
  );

  const demandeur =
    sortie.demande && sortie.demande.demandeur
      ? [sortie.demande.demandeur.prenom, sortie.demande.demandeur.nom]
          .map(texte)
          .filter(Boolean)
          .join(' ')
      : '';

  const montant = lignes.reduce((total, l) => {
    const montantLigne =
      l.montant != null && Number(l.montant) !== 0
        ? nombre(l.montant)
        : nombre(l.quantite) * nombre(l.valeur_unitaire);
    return total + montantLigne;
  }, 0);

  const justificatif = texte(sortie.justificatif);
  return [
    {
      id: sortie.documentId || String(sortie.id),
      reference: texte(sortie.reference) || `SORT-${sortie.id}`,
      dateValidation:
        texte(sortie.date_signature_logistique) ||
        texte(sortie.date_remise) ||
        texte(sortie.date_sortie),
      fournisseur: demandeur || texte(sortie.beneficiaire) || '—',
      pieceJustificative: justificatif && justificatif !== '—' ? justificatif : null,
      quantite: lignes.reduce((total, l) => total + nombre(l.quantite), 0),
      designation: designations.join(', ') || '—',
      numeroNomenclature: '',
      prixUnitaire: 0,
      montant,
      espece: '—',
      sens: 'Sortie',
      origine: 'entreprise',
    },
  ];
}

/**
 * Construit le registre complet, trié et numéroté.
 * `entrees` et `sorties` sont des enregistrements Strapi peuplés
 * (`lignes`, `fournisseur`, `demande.demandeur`).
 */
function construireRegistre({ entrees = [], sorties = [] }) {
  const lignes = [
    ...entrees.filter((e) => STATUTS_ENTREE.includes(e.statut)).flatMap(lignesDepuisEntree),
    ...sorties
      .filter((s) => STATUTS_SORTIE.includes(s.statut))
      .flatMap(lignesDepuisSortie),
  ];

  lignes.sort((a, b) => {
    if (a.dateValidation !== b.dateValidation) {
      return a.dateValidation > b.dateValidation ? -1 : 1;
    }
    return String(a.reference).localeCompare(String(b.reference));
  });

  return lignes.map((ligne, index) => ({
    ...ligne,
    numeroOrdre: `${texte(ligne.dateValidation).slice(0, 4) || new Date().getFullYear()}-${String(
      index + 1
    ).padStart(4, '0')}`,
  }));
}

/** Applique les filtres de l'écran (recherche, période, origine, sens). */
function filtrerLignes(lignes, criteres = {}) {
  const terme = texte(criteres.q).toLowerCase();
  const sens = texte(criteres.sens);
  const origine = texte(criteres.origine);
  const dateDebut = texte(criteres.dateDebut);
  const dateFin = texte(criteres.dateFin);

  return lignes.filter((ligne) => {
    if (sens && sens !== 'tout' && ligne.sens !== sens) return false;
    if (origine && ligne.origine !== origine) return false;
    if (dateDebut && ligne.dateValidation < dateDebut) return false;
    if (dateFin && ligne.dateValidation > dateFin) return false;
    if (terme) {
      const champs = [
        ligne.numeroOrdre,
        ligne.reference,
        ligne.designation,
        ligne.fournisseur,
        ligne.numeroNomenclature,
        ligne.pieceJustificative,
      ]
        .map((v) => texte(v).toLowerCase())
        .join(' ');
      if (!champs.includes(terme)) return false;
    }
    return true;
  });
}

function totaux(lignes) {
  return lignes.reduce(
    (acc, ligne) => ({
      quantite: acc.quantite + nombre(ligne.quantite),
      montant: acc.montant + nombre(ligne.montant),
    }),
    { quantite: 0, montant: 0 }
  );
}

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------

const COLONNES_PDF = [
  { cle: 'numeroOrdre', titre: 'N° écriture', largeur: 74 },
  { cle: 'dateValidation', titre: 'Validation', largeur: 60 },
  { cle: 'designation', titre: 'Désignation', largeur: 196 },
  { cle: 'sens', titre: 'Type', largeur: 46 },
  { cle: 'pieceJustificative', titre: 'Pièce jointe', largeur: 74 },
  { cle: 'quantite', titre: 'Qté', largeur: 32, align: 'right' },
  { cle: 'prixUnitaire', titre: 'P.U.', largeur: 76, align: 'right' },
  { cle: 'montant', titre: 'Montant', largeur: 82, align: 'right' },
  { cle: 'fournisseur', titre: 'Origine / Émetteur', largeur: 120 },
];

function valeurColonne(ligne, cle) {
  switch (cle) {
    case 'dateValidation':
      return dateFr(ligne.dateValidation);
    case 'quantite':
      return String(nombre(ligne.quantite));
    case 'prixUnitaire':
      return montantFr(ligne.prixUnitaire);
    case 'montant':
      return montantFr(ligne.montant);
    case 'pieceJustificative':
      return ligne.pieceJustificative || '—';
    default:
      return texte(ligne[cle]) || '—';
  }
}

/** Coupe un texte à la largeur disponible (ajoute une ellipse). */
function couper(doc, valeur, largeur, taille) {
  doc.fontSize(taille);
  const brut = textePdf(valeur);
  if (doc.widthOfString(brut) <= largeur) return brut;
  let coupe = brut;
  while (coupe.length > 1 && doc.widthOfString(`${coupe}…`) > largeur) {
    coupe = coupe.slice(0, -1);
  }
  return `${coupe}…`;
}

function sousTitreExport(options = {}) {
  const morceaux = [`${nombre(options.nombreLignes)} écriture(s)`];
  if (options.dateDebut || options.dateFin) {
    morceaux.push(
      `période ${dateFr(options.dateDebut) === '—' ? '…' : dateFr(options.dateDebut)} → ${
        dateFr(options.dateFin) === '—' ? '…' : dateFr(options.dateFin)
      }`
    );
  }
  if (options.sens && options.sens !== 'tout') morceaux.push(`sens ${options.sens}`);
  if (options.origine) morceaux.push(`origine ${options.origine}`);
  if (options.q) morceaux.push(`recherche « ${options.q} »`);
  morceaux.push(`édité le ${dateFr(new Date().toISOString().slice(0, 10))}`);
  return morceaux.join(' — ');
}

function dessinerEntetePage(doc, options, pageCourante) {
  const marge = doc.page.margins.left;
  const largeur = doc.page.width - marge - doc.page.margins.right;

  doc
    .fillColor('#5b6b7c')
    .font('Helvetica')
    .fontSize(7.5)
    .text(textePdf(MINISTERE), marge, 30, { width: largeur });

  doc
    .fillColor('#0f172a')
    .font('Helvetica-Bold')
    .fontSize(15)
    .text(textePdf(TITRE), marge, 44, { width: largeur });

  doc
    .fillColor('#334155')
    .font('Helvetica')
    .fontSize(8)
    .text(
      textePdf(
        "Registre officiel — écritures validées et sorties comptabilisées (3ᵉ signature du chef logistique)"
      ),
      marge,
      64,
      { width: largeur }
    )
    .text(textePdf(sousTitreExport(options)), marge, 76, { width: largeur });

  doc
    .strokeColor('#cbd5e1')
    .lineWidth(0.7)
    .moveTo(marge, 92)
    .lineTo(marge + largeur, 92)
    .stroke();

  if (pageCourante > 1) {
    doc
      .fillColor('#64748b')
      .fontSize(7)
      .text(`Page ${pageCourante}`, marge, 96, { width: largeur, align: 'right' });
  }
}

function dessinerEnteteTableau(doc, y) {
  const marge = doc.page.margins.left;
  const largeurTotale = COLONNES_PDF.reduce((t, c) => t + c.largeur, 0);

  doc.rect(marge, y, largeurTotale, 18).fill('#e2e8f0');
  let x = marge;
  doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(7.5);
  for (const colonne of COLONNES_PDF) {
    doc.text(textePdf(colonne.titre), x + 3, y + 5.5, {
      width: colonne.largeur - 6,
      align: colonne.align || 'left',
      lineBreak: false,
    });
    x += colonne.largeur;
  }
  return y + 18;
}

async function genererPdf(lignes, options = {}) {
  const doc = new PDFDocument({
    size: 'A4',
    layout: 'landscape',
    margins: { top: 30, bottom: 42, left: 32, right: 32 },
    bufferPages: true,
    info: { Title: TITRE, Author: 'ComptaMatiere' },
  });

  const morceaux = [];
  const termine = new Promise((resolve, reject) => {
    doc.on('data', (chunk) => morceaux.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(morceaux)));
    doc.on('error', reject);
  });

  const margeGauche = doc.page.margins.left;
  const largeurTotale = COLONNES_PDF.reduce((t, c) => t + c.largeur, 0);
  const basDePage = doc.page.height - doc.page.margins.bottom - 24;

  dessinerEntetePage(doc, options, 1);
  let y = dessinerEnteteTableau(doc, 104);
  let page = 1;

  lignes.forEach((ligne, index) => {
    const hauteur = 17;
    if (y + hauteur > basDePage) {
      doc.addPage();
      page += 1;
      dessinerEntetePage(doc, options, page);
      y = dessinerEnteteTableau(doc, 104);
    }

    if (index % 2 === 1) {
      doc.rect(margeGauche, y, largeurTotale, hauteur).fill('#f8fafc');
    }

    let x = margeGauche;
    for (const colonne of COLONNES_PDF) {
      const brut = valeurColonne(ligne, colonne.cle);
      const valeur = couper(doc, brut, colonne.largeur - 6, 7.5);
      doc
        .fillColor(colonne.cle === 'montant' ? '#0f766e' : '#1e293b')
        .font(colonne.cle === 'montant' ? 'Helvetica-Bold' : 'Helvetica')
        .fontSize(7.5)
        .text(valeur, x + 3, y + 5, {
          width: colonne.largeur - 6,
          align: colonne.align || 'left',
          lineBreak: false,
        });
      x += colonne.largeur;
    }

    doc
      .strokeColor('#e2e8f0')
      .lineWidth(0.5)
      .moveTo(margeGauche, y + hauteur)
      .lineTo(margeGauche + largeurTotale, y + hauteur)
      .stroke();

    y += hauteur;
  });

  // Totaux
  const tot = totaux(lignes);
  if (y + 26 > basDePage) {
    doc.addPage();
    page += 1;
    dessinerEntetePage(doc, options, page);
    y = 104;
  }
  doc
    .font('Helvetica-Bold')
    .fontSize(8)
    .fillColor('#0f172a')
    .text(
      textePdf(
        `TOTAL — ${nombre(lignes.length)} ligne(s) · ${nombre(tot.quantite)} unité(s) · ${montantFr(
          tot.montant
        )}`
      ),
      margeGauche,
      y + 8,
      { width: largeurTotale, align: 'right' }
    );

  // Pied de page numéroté sur toutes les pages
  const plage = doc.bufferedPageRange();
  for (let i = 0; i < plage.count; i += 1) {
    doc.switchToPage(plage.start + i);
    doc
      .font('Helvetica')
      .fontSize(7)
      .fillColor('#64748b')
      .text(
        `ComptaMatiere — Journal comptable · page ${i + 1}/${plage.count}`,
        margeGauche,
        doc.page.height - 26,
        { width: largeurTotale, align: 'center', lineBreak: false }
      );
  }

  doc.end();
  return termine;
}

// ---------------------------------------------------------------------------
// Excel
// ---------------------------------------------------------------------------

async function genererXlsx(lignes, options = {}) {
  const classeur = new ExcelJS.Workbook();
  classeur.creator = 'ComptaMatiere';
  classeur.created = new Date();
  const feuille = classeur.addWorksheet('Journal comptable', {
    views: [{ state: 'frozen', ySplit: 6, showGridLines: false }],
    pageSetup: {
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 },
    },
  });

  feuille.columns = [
    { key: 'numeroOrdre', width: 14 },
    { key: 'dateValidation', width: 12 },
    { key: 'designation', width: 40 },
    { key: 'sens', width: 10 },
    { key: 'origine', width: 14 },
    { key: 'pieceJustificative', width: 16 },
    { key: 'quantite', width: 8 },
    { key: 'prixUnitaire', width: 16 },
    { key: 'montant', width: 17 },
    { key: 'fournisseur', width: 28 },
    { key: 'reference', width: 16 },
  ];

  const derniereColonne = 'K';

  feuille.mergeCells(`A1:${derniereColonne}1`);
  feuille.getCell('A1').value = MINISTERE;
  feuille.getCell('A1').font = { size: 9, color: { argb: 'FF64748B' } };

  feuille.mergeCells(`A2:${derniereColonne}2`);
  feuille.getCell('A2').value = TITRE;
  feuille.getCell('A2').font = { size: 15, bold: true, color: { argb: 'FF0F172A' } };

  feuille.mergeCells(`A3:${derniereColonne}3`);
  feuille.getCell('A3').value =
    "Registre officiel — écritures validées et sorties comptabilisées (3ᵉ signature du chef logistique)";
  feuille.getCell('A3').font = { size: 9, color: { argb: 'FF334155' } };

  feuille.mergeCells(`A4:${derniereColonne}4`);
  feuille.getCell('A4').value = sousTitreExport({ ...options, nombreLignes: lignes.length });
  feuille.getCell('A4').font = { size: 9, italic: true, color: { argb: 'FF64748B' } };

  const entetes = [
    'N° écriture',
    'Validation',
    'Désignation',
    'Type',
    'Origine',
    'Pièce jointe',
    'Quantité',
    'P.U.',
    'Montant',
    'Origine / Émetteur',
    'Référence',
  ];
  const ligneEntete = feuille.getRow(6);
  ligneEntete.values = entetes;
  ligneEntete.height = 20;
  ligneEntete.font = { bold: true, size: 9, color: { argb: 'FF0F172A' } };
  ligneEntete.alignment = { vertical: 'middle' };
  ligneEntete.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFE2E8F0' } };
    cell.border = { bottom: { style: 'thin', color: { argb: 'FF94A3B8' } } };
  });

  lignes.forEach((ligne, index) => {
    const row = feuille.getRow(7 + index);
    row.values = [
      ligne.numeroOrdre,
      dateFr(ligne.dateValidation),
      ligne.designation,
      ligne.sens,
      ligne.origine,
      ligne.pieceJustificative || '—',
      nombre(ligne.quantite),
      nombre(ligne.prixUnitaire),
      nombre(ligne.montant),
      ligne.fournisseur,
      ligne.reference,
    ];
    row.font = { size: 9, color: { argb: 'FF1E293B' } };
    row.alignment = { vertical: 'middle' };
    row.getCell(1).font = { size: 9, color: { argb: 'FF0F766E' } };
    row.getCell(7).numFmt = '#,##0';
    row.getCell(8).numFmt = '#,##0 "Ar"';
    row.getCell(9).numFmt = '#,##0 "Ar"';
    row.getCell(9).font = { size: 9, bold: true, color: { argb: 'FF0F766E' } };
    row.eachCell((cell) => {
      cell.border = { bottom: { style: 'hair', color: { argb: 'FFE2E8F0' } } };
    });
    if (index % 2 === 1) {
      row.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF8FAFC' } };
      });
    }
  });

  const tot = totaux(lignes);
  const ligneTotal = feuille.getRow(7 + lignes.length);
  ligneTotal.values = ['TOTAL', '', `${lignes.length} ligne(s)`, '', '', '', tot.quantite, '', tot.montant, '', ''];
  ligneTotal.font = { bold: true, size: 9, color: { argb: 'FF0F172A' } };
  ligneTotal.getCell(7).numFmt = '#,##0';
  ligneTotal.getCell(9).numFmt = '#,##0 "Ar"';
  ligneTotal.eachCell((cell) => {
    cell.border = { top: { style: 'thin', color: { argb: 'FF94A3B8' } } };
  });

  feuille.headerFooter.oddFooter =
    '&L&8ComptaMatiere — Journal comptable&R&8Page &P / &N';

  const buffer = await classeur.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

module.exports = {
  construireRegistre,
  filtrerLignes,
  genererPdf,
  genererXlsx,
  totaux,
  STATUTS_ENTREE,
  STATUTS_SORTIE,
};
