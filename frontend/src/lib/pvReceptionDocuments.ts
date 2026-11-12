// ---------------------------------------------------------------------------
// PROCÈS-VERBAL DE RÉCEPTION — exports PDF et Excel.
//
// Le PV est produit à l'étape 4 du flux « Arrivée matériel », quand les trois
// signatures du circuit (magasinier, logistique, dépositaire) sont posées.
// Les deux exports partent du même modèle que le document affiché à l'écran :
// bon de livraison, articles contrôlés et signataires réels du serveur.
// ---------------------------------------------------------------------------

import { jsPDF } from "jspdf"
import autoTable from "jspdf-autotable"
import ExcelJS from "exceljs"
import type { ReceptionData } from "../types/accounting"
import type { EntreeRecord } from "./movements"

export interface PvReceptionLigne {
  numero: number
  designation: string
  nomenclature: string
  quantiteCommandee: number
  quantiteLivree: number
  prixUnitaire: number
  montant: number
  etat: string
}

export interface PvReceptionSignataire {
  role: string
  nom: string
  date: string
  signe: boolean
}

export interface PvReceptionModele {
  reference: string
  fournisseur: string
  numeroBL: string
  dateBL: string
  journalEntryId: string
  dateReception: string
  observations: string
  lignes: PvReceptionLigne[]
  totalQuantite: number
  totalMontant: number
  signataires: PvReceptionSignataire[]
}

const ETATS: Record<string, string> = {
  neuf: "Neuf",
  bon: "Bon",
  moyen: "Moyen",
  defaillant: "Défaillant",
}

function textePdf(value: string): string {
  return (value || "")
    .replace(/\u202f|\u00a0/g, " ")
    .replace(/[→↓↑⇐⇒]/g, "-")
    .replace(/✓/g, "OK")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
}

function nombreFr(n: number, decimales = 2): string {
  return (Number(n) || 0).toLocaleString("fr-FR", {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimales,
  })
}

function dateFr(iso?: string | null): string {
  if (!iso) return "—"
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? iso : date.toLocaleDateString("fr-FR")
}

/**
 * Construit le modèle du PV à partir des données de l'écran et de l'entrée
 * serveur (seule source des signatures et de la référence).
 */
export function modelePvReception(
  data: ReceptionData,
  {
    entree,
    magasinierName = "",
    depositaireName = "",
    logistiqueName = "",
  }: {
    entree?: EntreeRecord | null
    magasinierName?: string
    depositaireName?: string
    logistiqueName?: string
  } = {}
): PvReceptionModele {
  const lignes: PvReceptionLigne[] = data.articles.map((article, index) => {
    const controle = data.controles.find((c) => c.articleId === article.id)
    return {
      numero: index + 1,
      designation: article.designation || "—",
      nomenclature: article.nomenclature || "—",
      quantiteCommandee: Number(article.quantiteCommandee) || 0,
      quantiteLivree: Number(article.quantiteLivree) || 0,
      prixUnitaire: Number(article.prixUnitaire) || 0,
      montant:
        (Number(article.quantiteLivree) || 0) *
        (Number(article.prixUnitaire) || 0),
      etat: controle ? ETATS[controle.etat] ?? controle.etat : "Non contrôlé",
    }
  })

  const signatures = entree?.signatures ?? {}
  const signataires = entree?.signataires ?? {}

  return {
    reference: entree?.reference || data.numeroBL || "—",
    fournisseur: data.fournisseur || "—",
    numeroBL: data.numeroBL || "—",
    dateBL: data.dateBL || "",
    journalEntryId: data.journalEntryId || "—",
    dateReception: entree?.dateEntree || data.dateEnregistrement || "",
    observations: data.observationsBL || "",
    lignes,
    totalQuantite: lignes.reduce((somme, l) => somme + l.quantiteLivree, 0),
    totalMontant: lignes.reduce((somme, l) => somme + l.montant, 0),
    signataires: [
      {
        role: "LE MAGASINIER",
        nom: signataires.chefService1 || magasinierName,
        date: signatures.chefService1 || "",
        signe: !!signatures.chefService1,
      },
      {
        role: "LA LOGISTIQUE",
        nom: signataires.chefService2 || logistiqueName,
        date: signatures.chefService2 || "",
        signe: !!signatures.chefService2,
      },
      {
        role: "LE DÉPOSITAIRE COMPTABLE",
        nom: signataires.depositaire || depositaireName,
        date: signatures.depositaire || "",
        signe: !!signatures.depositaire,
      },
    ],
  }
}

// ---------------------------------------------------------------------------
// PDF
// ---------------------------------------------------------------------------

/** Génère le procès-verbal de réception au format PDF (A4 portrait). */
export function genererPdfPvReception(
  modele: PvReceptionModele,
  action: "download" | "preview" = "download"
): void {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" })
  const largeur = doc.internal.pageSize.getWidth()
  const marge = 16
  const utile = largeur - marge * 2
  let y = 18

  doc.setTextColor(15, 23, 42)
  doc.setFont("helvetica", "bold")
  doc.setFontSize(8)
  doc.text("RÉPUBLIQUE DE MADAGASCAR", largeur / 2, y, { align: "center" })
  y += 5
  doc.setFont("helvetica", "normal")
  doc.setFontSize(8)
  doc.text("MINISTÈRE DE L'ÉCONOMIE ET DES FINANCES", largeur / 2, y, {
    align: "center",
  })
  y += 9

  doc.setFont("helvetica", "bold")
  doc.setFontSize(14)
  doc.text("PROCÈS-VERBAL DE RÉCEPTION", largeur / 2, y, { align: "center" })
  y += 6
  doc.setFont("helvetica", "normal")
  doc.setFontSize(9)
  doc.text(
    textePdf(
      `Réception de matériel — ${modele.reference} — ${dateFr(
        modele.dateReception
      )}`
    ),
    largeur / 2,
    y,
    { align: "center" }
  )
  y += 8

  // Identification du bon de livraison, en grille 2 x 2.
  const info: Array<[string, string, string, string]> = [
    ["Fournisseur", modele.fournisseur, "N° bon de livraison", modele.numeroBL],
    ["Date du BL", modele.dateBL || "—", "N° écriture journal", modele.journalEntryId],
  ]
  const hLigne = 7
  info.forEach(([l1, v1, l2, v2]) => {
    const colonnes: Array<[string, string, boolean]> = [
      [l1, v1, true],
      [l2, v2, true],
    ]
    let x = marge
    colonnes.forEach(([label, valeur, gras]) => {
      const wLabel = utile * 0.22
      const wValue = utile * 0.28
      doc.setFillColor(241, 245, 249)
      doc.setDrawColor(148, 163, 184)
      doc.setLineWidth(0.2)
      doc.rect(x, y, wLabel, hLigne, "FD")
      doc.setFont("helvetica", "bold")
      doc.setFontSize(7.5)
      doc.text(textePdf(label), x + 1.5, y + 4.5)
      doc.rect(x + wLabel, y, wValue, hLigne)
      doc.setFont("helvetica", gras ? "bold" : "normal")
      doc.text(textePdf(valeur || "—"), x + wLabel + 1.5, y + 4.5, {
        maxWidth: wValue - 3,
      })
      x += wLabel + wValue
    })
    y += hLigne
  })
  y += 6

  autoTable(doc, {
    startY: y,
    head: [
      [
        "#",
        "Désignation",
        "Nomenclature",
        "Qté cmd.",
        "Qté livrée",
        "P.U.",
        "Total",
        "État constaté",
      ],
    ],
    body: modele.lignes.map((l) => [
      l.numero,
      l.designation,
      l.nomenclature,
      l.quantiteCommandee,
      l.quantiteLivree,
      nombreFr(l.prixUnitaire),
      nombreFr(l.montant),
      l.etat,
    ]),
    foot: [
      [
        "",
        "TOTAL GÉNÉRAL",
        "",
        "",
        nombreFr(modele.totalQuantite, 0),
        "",
        nombreFr(modele.totalMontant),
        "",
      ],
    ],
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 7.5,
      cellPadding: 1.5,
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
    },
    footStyles: {
      fillColor: [241, 245, 249],
      textColor: [15, 23, 42],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { cellWidth: 8, halign: "center" },
      1: { cellWidth: 52 },
      2: { cellWidth: 20, halign: "center" },
      3: { cellWidth: 16, halign: "right" },
      4: { cellWidth: 18, halign: "right" },
      5: { cellWidth: 22, halign: "right" },
      6: { cellWidth: 24, halign: "right" },
      7: { cellWidth: 22, halign: "center" },
    },
    margin: { left: marge, right: marge },
  })

  type AutoTableDoc = { lastAutoTable?: { finalY: number } }
  let cur = ((doc as unknown as AutoTableDoc).lastAutoTable?.finalY ?? y) + 8

  if (modele.observations) {
    doc.setFont("helvetica", "bold")
    doc.setFontSize(8)
    doc.text("Observations :", marge, cur)
    doc.setFont("helvetica", "normal")
    const texte = doc.splitTextToSize(textePdf(modele.observations), utile)
    doc.text(texte, marge, cur + 4.5)
    cur += 4.5 + texte.length * 4 + 4
  }

  // Signatures : trois colonnes.
  const boiteW = (utile - 8) / 3
  const boiteH = 30
  if (cur + boiteH > 275) {
    doc.addPage()
    cur = 20
  }
  modele.signataires.forEach((signataire, index) => {
    const x = marge + index * (boiteW + 4)
    doc.setDrawColor(15, 23, 42)
    doc.setLineWidth(0.3)
    doc.rect(x, cur, boiteW, boiteH)
    doc.setFont("helvetica", "bold")
    doc.setFontSize(7.5)
    doc.text(textePdf(signataire.role), x + boiteW / 2, cur + 5, {
      align: "center",
      maxWidth: boiteW - 4,
    })
    doc.setFont("helvetica", "normal")
    doc.setFontSize(7)
    doc.setTextColor(51, 65, 85)
    doc.text(`Nom : ${textePdf(signataire.nom || "—")}`, x + 2, cur + 11, {
      maxWidth: boiteW - 4,
    })
    doc.text(
      signataire.signe
        ? `Signé le ${dateFr(signataire.date)}`
        : "En attente de signature",
      x + 2,
      cur + 16,
      { maxWidth: boiteW - 4 }
    )
    doc.setDrawColor(148, 163, 184)
    doc.setLineWidth(0.2)
    doc.line(x + 4, cur + 24, x + boiteW - 4, cur + 24)
    doc.setFontSize(6.5)
    doc.text("Signature", x + boiteW / 2, cur + 27.5, { align: "center" })
  })

  const totalPages = doc.getNumberOfPages()
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page)
    doc.setFont("helvetica", "normal")
    doc.setFontSize(7)
    doc.setTextColor(100, 116, 139)
    doc.text(
      `PV de réception ${modele.reference} — page ${page}/${totalPages}`,
      largeur / 2,
      doc.internal.pageSize.getHeight() - 8,
      { align: "center" }
    )
  }

  const nom = `PV_reception_${modele.reference.replace(/[^\w-]/g, "")}.pdf`
  if (action === "preview") {
    window.open(doc.output("bloburl"), "_blank")
  } else {
    doc.save(nom)
  }
}

// ---------------------------------------------------------------------------
// Excel
// ---------------------------------------------------------------------------

/** Génère le procès-verbal de réception au format classeur Excel (.xlsx). */
export async function genererExcelPvReception(
  modele: PvReceptionModele
): Promise<void> {
  const wb = new ExcelJS.Workbook()
  wb.creator = "AssetTrack"
  wb.created = new Date()
  const ws = wb.addWorksheet("PV de réception", {
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true },
  })

  const nbColonnes = 8
  ws.columns = [
    { width: 5 },
    { width: 32 },
    { width: 12 },
    { width: 9 },
    { width: 10 },
    { width: 14 },
    { width: 16 },
    { width: 14 },
  ]

  const bordure = {
    top: { style: "thin" as const },
    left: { style: "thin" as const },
    bottom: { style: "thin" as const },
    right: { style: "thin" as const },
  }

  const fusion = (
    ligne: number,
    valeur: string,
    options: { bold?: boolean; size?: number; aligne?: "left" | "center" } = {}
  ) => {
    ws.mergeCells(ligne, 1, ligne, nbColonnes)
    const cell = ws.getCell(ligne, 1)
    cell.value = valeur
    cell.font = { bold: options.bold ?? false, size: options.size ?? 9 }
    cell.alignment = { horizontal: options.aligne ?? "center", wrapText: true }
  }

  let ligne = 1
  fusion(ligne, "RÉPUBLIQUE DE MADAGASCAR", { bold: true })
  ligne += 1
  fusion(ligne, "MINISTÈRE DE L'ÉCONOMIE ET DES FINANCES")
  ligne += 2
  fusion(ligne, "PROCÈS-VERBAL DE RÉCEPTION", { bold: true, size: 14 })
  ligne += 1
  fusion(
    ligne,
    `Réception de matériel — ${modele.reference} — ${dateFr(
      modele.dateReception
    )}`,
    { size: 9 }
  )
  ligne += 2

  const info: Array<[string, string]> = [
    ["Fournisseur", modele.fournisseur],
    ["N° bon de livraison", modele.numeroBL],
    ["Date du BL", modele.dateBL || "—"],
    ["N° écriture journal", modele.journalEntryId],
  ]
  info.forEach(([label, valeur]) => {
    const cellLabel = ws.getCell(ligne, 1)
    ws.mergeCells(ligne, 1, ligne, 2)
    cellLabel.value = label
    cellLabel.font = { bold: true, size: 8 }
    cellLabel.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } }
    cellLabel.border = bordure

    ws.mergeCells(ligne, 3, ligne, nbColonnes)
    const cellValeur = ws.getCell(ligne, 3)
    cellValeur.value = valeur || "—"
    cellValeur.font = { size: 8 }
    cellValeur.border = bordure
    ligne += 1
  })
  ligne += 1

  const entetes = [
    "#",
    "Désignation",
    "Nomenclature",
    "Qté cmd.",
    "Qté livrée",
    "P.U.",
    "Total",
    "État constaté",
  ]
  entetes.forEach((titre, index) => {
    const cell = ws.getCell(ligne, index + 1)
    cell.value = titre
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 8 }
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } }
    cell.alignment = { horizontal: "center", vertical: "middle", wrapText: true }
    cell.border = bordure
  })
  ligne += 1

  modele.lignes.forEach((item) => {
    const valeurs = [
      item.numero,
      item.designation,
      item.nomenclature,
      item.quantiteCommandee,
      item.quantiteLivree,
      nombreFr(item.prixUnitaire),
      nombreFr(item.montant),
      item.etat,
    ]
    valeurs.forEach((valeur, index) => {
      const cell = ws.getCell(ligne, index + 1)
      cell.value = valeur
      cell.font = { size: 8 }
      cell.border = bordure
      cell.alignment = {
        vertical: "middle",
        horizontal:
          index === 0 || index === 2 || index === 7
            ? "center"
            : index >= 3
            ? "right"
            : "left",
        wrapText: index === 1,
      }
    })
    ligne += 1
  })

  const ligneTotaux = ligne
  const totaux = [
    "",
    "TOTAL GÉNÉRAL",
    "",
    "",
    nombreFr(modele.totalQuantite, 0),
    "",
    nombreFr(modele.totalMontant),
    "",
  ]
  totaux.forEach((valeur, index) => {
    const cell = ws.getCell(ligneTotaux, index + 1)
    cell.value = valeur
    cell.font = { bold: true, size: 8 }
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } }
    cell.border = bordure
    cell.alignment = { horizontal: index >= 4 ? "right" : "left" }
  })
  ligne += 2

  if (modele.observations) {
    fusion(ligne, `Observations : ${modele.observations}`, {
      aligne: "left",
      size: 8,
    })
    ligne += 2
  }

  // Signatures : trois blocs de colonnes disjoints (aucune fusion croisée).
  const plages: Array<[number, number]> = [
    [1, 3],
    [4, 5],
    [6, nbColonnes],
  ]
  modele.signataires.forEach((signataire, index) => {
    const [colonne, fin] = plages[index] ?? [1, 2]
    ws.mergeCells(ligne, colonne, ligne, fin)
    const titre = ws.getCell(ligne, colonne)
    titre.value = signataire.role
    titre.font = { bold: true, size: 8 }
    titre.border = bordure
    titre.alignment = { horizontal: "center", wrapText: true }

    ws.mergeCells(ligne + 1, colonne, ligne + 1, fin)
    const nom = ws.getCell(ligne + 1, colonne)
    nom.value = signataire.signe
      ? `${signataire.nom || "—"} — signé le ${dateFr(signataire.date)}`
      : "En attente de signature"
    nom.font = { size: 8 }
    nom.border = bordure
    nom.alignment = { horizontal: "center", wrapText: true }

    ws.mergeCells(ligne + 2, colonne, ligne + 2, fin)
    const zone = ws.getCell(ligne + 2, colonne)
    zone.value = ""
    zone.border = bordure
    ws.getRow(ligne + 2).height = 34
  })
  ligne += 4

  fusion(ligne, `Document généré le ${new Date().toLocaleDateString("fr-FR")}`, {
    size: 7,
  })

  ws.pageSetup.printArea = `A1:H${ligne}`
  ws.pageSetup.margins = {
    left: 0.6,
    right: 0.6,
    top: 0.6,
    bottom: 0.6,
    header: 0.2,
    footer: 0.2,
  }

  const buffer = await wb.xlsx.writeBuffer()
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  })
  const url = URL.createObjectURL(blob)
  const lien = document.createElement("a")
  lien.href = url
  lien.download = `PV_reception_${modele.reference.replace(/[^\w-]/g, "")}.xlsx`
  lien.click()
  URL.revokeObjectURL(url)
}
