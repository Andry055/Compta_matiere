// ---------------------------------------------------------------------------
// Journal de comptabilité matière — exports PDF et Excel.
//
// Les deux exports partent des MÊMES lignes que celles affichées à l'écran
// (registre filtré et trié), afin que le document papier corresponde
// exactement à ce que l'utilisateur voit.
//
// PDF   : jsPDF + jspdf-autotable (A4 paysage, en-tête ministère, totaux).
// Excel : exceljs (A4 paysage, bordures, totaux, zone imprimable).
// ---------------------------------------------------------------------------

import { jsPDF } from "jspdf"
import autoTable from "jspdf-autotable"
import ExcelJS from "exceljs"
import type { JournalLigne } from "./journal-registre"
import { MINISTERE } from "./redditionDocuments"

const TITRE = "JOURNAL DE COMPTABILITÉ MATIÈRE"

const COLONNES = [
  "N° ordre",
  "Référence",
  "Date",
  "Sens",
  "Désignation",
  "Nomenclature",
  "Fournisseur",
  "P. justificative",
  "Qté",
  "P.U.",
  "Montant",
]

/** jsPDF encode en WinAnsi : on neutralise les caractères non représentables. */
function textePdf(value: string): string {
  return (value || "")
    .replace(/\u202f|\u00a0/g, " ")
    .replace(/[→↓↑⇐⇒]/g, "-")
    .replace(/✓/g, "OK")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
}

function nombreFr(n: number, decimales = 2): string {
  const valeur = Number(n) || 0
  return valeur.toLocaleString("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimales,
  })
}

function dateFr(iso?: string | null): string {
  if (!iso) return "—"
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString("fr-FR")
}

function ligneTableau(ligne: JournalLigne): (string | number)[] {
  return [
    ligne.numeroOrdre,
    ligne.reference,
    dateFr(ligne.dateValidation),
    ligne.sens,
    ligne.designation,
    ligne.numeroNomenclature || "—",
    ligne.fournisseur || "—",
    ligne.pieceJustificative || "—",
    ligne.quantite,
    nombreFr(ligne.prixUnitaire, 2),
    nombreFr(ligne.montant, 2),
  ]
}

export interface OptionsExportJournal {
  /** Sous-titre (période, filtres appliqués…). */
  sousTitre?: string
  /** Nom du fichier sans extension ; par défaut « Journal_comptabilite ». */
  nomFichier?: string
}

function totaux(lignes: JournalLigne[]): { quantite: number; montant: number } {
  return lignes.reduce(
    (acc, ligne) => ({
      quantite: acc.quantite + (Number(ligne.quantite) || 0),
      montant: acc.montant + (Number(ligne.montant) || 0),
    }),
    { quantite: 0, montant: 0 }
  )
}

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------

/** Génère le registre au format PDF (A4 paysage, une ligne par écriture). */
export function genererPdfJournal(
  lignes: JournalLigne[],
  options: OptionsExportJournal & { action?: "download" | "preview" } = {}
): void {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" })
  const largeur = doc.internal.pageSize.getWidth()
  const marge = 12

  doc.setTextColor(15, 23, 42)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(9)
  doc.text(textePdf(MINISTERE), marge, 14)

  doc.setFontSize(14)
  doc.text(TITRE, largeur / 2, 24, { align: "center" })

  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  const sousTitre =
    options.sousTitre ??
    `${lignes.length} écriture(s) — édité le ${new Date().toLocaleDateString("fr-FR")}`
  doc.text(textePdf(sousTitre), largeur / 2, 30, { align: "center" })

  const { quantite, montant } = totaux(lignes)

  autoTable(doc, {
    startY: 36,
    head: [COLONNES],
    body: lignes.map(ligneTableau),
    foot: [
      [
        "TOTAUX",
        "",
        "",
        "",
        "",
        "",
        "",
        "",
        nombreFr(quantite, 0),
        "",
        nombreFr(montant, 2),
      ],
    ],
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 7,
      cellPadding: 1.2,
      textColor: [15, 23, 42],
      lineColor: [148, 163, 184],
      lineWidth: 0.15,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: "bold",
      halign: "center",
      fontSize: 7,
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { cellWidth: 20 },
      1: { cellWidth: 24 },
      2: { cellWidth: 17 },
      3: { cellWidth: 14, halign: "center" },
      4: { cellWidth: 52 },
      5: { cellWidth: 18, halign: "center" },
      6: { cellWidth: 34 },
      7: { cellWidth: 24 },
      8: { cellWidth: 12, halign: "right" },
      9: { cellWidth: 22, halign: "right" },
      10: { cellWidth: 26, halign: "right" },
    },
    margin: { left: marge, right: marge },
  })

  const totalPages = doc.getNumberOfPages()
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page)
    doc.setFont("helvetica", "normal")
    doc.setFontSize(7)
    doc.setTextColor(100, 116, 139)
    doc.text(
      `${TITRE} — page ${page}/${totalPages}`,
      largeur / 2,
      doc.internal.pageSize.getHeight() - 6,
      { align: "center" }
    )
  }

  const nom = `${options.nomFichier ?? "Journal_comptabilite"}.pdf`
  if (options.action === "preview") {
    window.open(doc.output("bloburl"), "_blank")
  } else {
    doc.save(nom)
  }
}

// ---------------------------------------------------------------------------
// Excel
// ---------------------------------------------------------------------------

/** Génère le registre au format classeur Excel (.xlsx, A4 paysage). */
export async function genererExcelJournal(
  lignes: JournalLigne[],
  options: OptionsExportJournal = {}
): Promise<void> {
  const wb = new ExcelJS.Workbook()
  wb.creator = "ComptaMatiere"
  wb.created = new Date()
  const ws = wb.addWorksheet("Journal", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true },
  })

  const nbColonnes = COLONNES.length
  ws.columns = [
    { width: 12 },
    { width: 16 },
    { width: 12 },
    { width: 9 },
    { width: 34 },
    { width: 12 },
    { width: 24 },
    { width: 16 },
    { width: 7 },
    { width: 16 },
    { width: 18 },
  ]

  const bordure = {
    top: { style: "thin" as const },
    left: { style: "thin" as const },
    bottom: { style: "thin" as const },
    right: { style: "thin" as const },
  }

  let ligne = 1

  ws.mergeCells(ligne, 1, ligne, nbColonnes)
  const cellMinistere = ws.getCell(ligne, 1)
  cellMinistere.value = MINISTERE
  cellMinistere.font = { bold: true, size: 9 }
  cellMinistere.alignment = { horizontal: "center" }
  ligne += 2

  ws.mergeCells(ligne, 1, ligne, nbColonnes)
  const cellTitre = ws.getCell(ligne, 1)
  cellTitre.value = TITRE
  cellTitre.font = { bold: true, size: 14 }
  cellTitre.alignment = { horizontal: "center" }
  ligne += 1

  ws.mergeCells(ligne, 1, ligne, nbColonnes)
  const cellSousTitre = ws.getCell(ligne, 1)
  cellSousTitre.value =
    options.sousTitre ??
    `${lignes.length} écriture(s) — édité le ${new Date().toLocaleDateString("fr-FR")}`
  cellSousTitre.font = { size: 9, italic: true }
  cellSousTitre.alignment = { horizontal: "center" }
  ligne += 2

  const ligneEntete = ligne
  COLONNES.forEach((titre, index) => {
    const cell = ws.getCell(ligneEntete, index + 1)
    cell.value = titre
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 8 }
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } }
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true }
    cell.border = bordure
  })
  ligne += 1

  lignes.forEach((item) => {
    ligneTableau(item).forEach((valeur, index) => {
      const cell = ws.getCell(ligne, index + 1)
      cell.value = valeur
      cell.font = { size: 8 }
      cell.border = bordure
      cell.alignment = {
        vertical: "middle",
        horizontal: index >= 8 ? "right" : index === 3 || index === 5 ? "center" : "left",
        wrapText: index === 4 || index === 6,
      }
    })
    ligne += 1
  })

  const { quantite, montant } = totaux(lignes)
  const ligneTotaux = ligne
  const valeursTotaux: (string | number)[] = [
    "TOTAUX",
    "",
    "",
    "",
    `${lignes.length} écriture(s)`,
    "",
    "",
    "",
    quantite,
    "",
    montant,
  ]
  valeursTotaux.forEach((valeur, index) => {
    const cell = ws.getCell(ligneTotaux, index + 1)
    cell.value = valeur
    cell.font = { bold: true, size: 8 }
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } }
    cell.border = bordure
    cell.alignment = {
      horizontal: index >= 8 ? "right" : index === 4 ? "center" : "left",
    }
  })

  ws.getColumn(9).numFmt = "# ##0"
  ws.getColumn(11).numFmt = "# ##0.00"

  ws.pageSetup.printArea = `A1:K${ligneTotaux}`
  ws.pageSetup.margins = { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 }

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  })
  const url = URL.createObjectURL(blob)
  const lien = document.createElement("a")
  lien.href = url
  lien.download = `${options.nomFichier ?? "Journal_comptabilite"}.xlsx`
  lien.click()
  URL.revokeObjectURL(url)
}
