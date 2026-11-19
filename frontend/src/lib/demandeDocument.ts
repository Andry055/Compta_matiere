import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";
import type { DemandeRecord } from "./demandes";

/**
 * FICHE DE DEMANDE DE MATÉRIEL
 * ---------------------------------------------------------------------------
 * Document récapitulatif d'une demande (DEM-AAAA-NNN), consultable par le
 * demandeur depuis le détail de sa demande. Mêmes technologies que les autres
 * documents du projet : jsPDF + jspdf-autotable pour le PDF, ExcelJS pour le
 * classeur.
 */

const TITRE = "DEMANDE DE MATÉRIEL";
const COLONNES = ["N°", "Catégorie", "Matériel", "Qté", "Détenteur", "Motif"];

function dateFr(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("fr-FR");
}

/** jsPDF encode en WinAnsi : on neutralise les caractères non supportés. */
function textePdf(value: string): string {
  return (value || "")
    .replace(/\u202f|\u00a0/g, " ")
    .replace(/[→↓↑⇐⇒]/g, "-")
    .replace(/✓/g, "OK")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");
}

function nomFichier(demande: DemandeRecord): string {
  return (demande.reference || "demande").replace(/[^a-zA-Z0-9_-]+/g, "_");
}

function lignesDocument(demande: DemandeRecord) {
  return (demande.lignes ?? []).map((ligne, index) => [
    index + 1,
    ligne.categorie || "—",
    ligne.materiel || "—",
    Number(ligne.quantite) || 0,
    ligne.detenteur || "—",
    ligne.motif || "—",
  ]);
}

/** Bloc d'informations générales, commun au PDF (libellé, valeur). */
function informationsDocument(demande: DemandeRecord): Array<[string, string]> {
  return [
    ["Statut", demande.statut || "—"],
    ["Priorité", demande.priorite || "—"],
    ["Date de la demande", dateFr(demande.date)],
    ["Demandeur", demande.demandeur || "—"],
    ["Fonction", demande.fonction || "—"],
    ["Direction", demande.direction || "—"],
    ["Service", demande.service || "—"],
    ["Validée par", demande.validePar || "—"],
    ["Sortie associée", demande.sortieReference || "—"],
  ];
}

export function genererPdfDemande(
  demande: DemandeRecord,
  action: "download" | "preview" = "download"
): void {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const largeur = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.setTextColor(15, 58, 107);
  doc.text(TITRE, largeur / 2, 18, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(60, 60, 60);
  doc.text(
    textePdf(
      `Référence ${demande.reference || "—"} — éditée le ${new Date().toLocaleDateString("fr-FR")}`
    ),
    largeur / 2,
    25,
    { align: "center" }
  );

  doc.setFontSize(8.5);
  let y = 33;
  for (const [libelle, valeur] of informationsDocument(demande)) {
    doc.setFont("helvetica", "bold");
    doc.text(`${textePdf(libelle)} :`, 15, y);
    doc.setFont("helvetica", "normal");
    doc.text(textePdf(valeur), 52, y);
    y += 5;
  }

  autoTable(doc, {
    startY: y + 3,
    head: [COLONNES],
    body: lignesDocument(demande).map((ligne) =>
      ligne.map((cellule) => (typeof cellule === "string" ? textePdf(cellule) : cellule))
    ),
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 8,
      cellPadding: 2,
      overflow: "linebreak",
      valign: "middle",
    },
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 28 },
      2: { cellWidth: 55 },
      3: { cellWidth: 14, halign: "center" },
      4: { cellWidth: 40 },
      5: { cellWidth: 38 },
    },
    margin: { left: 15, right: 15 },
  });

  const apresTable = (doc as unknown as { lastAutoTable?: { finalY: number } })
    .lastAutoTable?.finalY;
  let yTexte = (apresTable ?? y) + 10;

  const ajouterBloc = (titre: string, contenu: string) => {
    if (!contenu) return;
    if (yTexte > 255) {
      doc.addPage();
      yTexte = 20;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(15, 58, 107);
    doc.text(textePdf(titre), 15, yTexte);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(60, 60, 60);
    doc.setFontSize(8.5);
    const lignes = doc.splitTextToSize(textePdf(contenu), largeur - 30);
    doc.text(lignes, 15, yTexte + 5);
    yTexte += 5 + lignes.length * 4 + 4;
  };

  ajouterBloc("Observation", demande.observation || "");
  ajouterBloc("Motif du rejet", demande.motifRejet || "");

  if (action === "preview") {
    const url = doc.output("bloburl");
    window.open(String(url), "_blank", "noopener,noreferrer");
  } else {
    doc.save(`Demande_${nomFichier(demande)}.pdf`);
  }
}

export async function genererExcelDemande(demande: DemandeRecord): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "ComptaMatiere";
  workbook.created = new Date();
  const worksheet = workbook.addWorksheet("Demande", {
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true },
  });

  worksheet.columns = [
    { width: 7 },
    { width: 24 },
    { width: 40 },
    { width: 10 },
    { width: 30 },
    { width: 40 },
  ];

  worksheet.mergeCells(1, 1, 1, COLONNES.length);
  worksheet.getCell(1, 1).value = TITRE;
  worksheet.getCell(1, 1).font = { bold: true, size: 15, color: { argb: "FF0F3A6B" } };
  worksheet.getCell(1, 1).alignment = { horizontal: "center" };

  worksheet.mergeCells(2, 1, 2, COLONNES.length);
  worksheet.getCell(2, 1).value = `Référence ${demande.reference || "—"}`;
  worksheet.getCell(2, 1).font = { bold: true, size: 12 };
  worksheet.getCell(2, 1).alignment = { horizontal: "center" };

  informationsDocument(demande).forEach(([libelle, valeur], index) => {
    const row = worksheet.getRow(4 + index);
    row.getCell(1).value = libelle;
    row.getCell(1).font = { bold: true };
    worksheet.mergeCells(4 + index, 2, 4 + index, COLONNES.length);
    row.getCell(2).value = valeur;
  });

  const ligneEntete = 4 + informationsDocument(demande).length + 1;
  const headerRow = worksheet.getRow(ligneEntete);
  headerRow.values = COLONNES;
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF1E3A8A" } };
    cell.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    cell.border = {
      top: { style: "thin" },
      left: { style: "thin" },
      bottom: { style: "thin" },
      right: { style: "thin" },
    };
  });

  lignesDocument(demande).forEach((values) => {
    const row = worksheet.addRow(values);
    row.alignment = { vertical: "top", wrapText: true };
    row.eachCell((cell) => {
      cell.border = {
        top: { style: "thin" },
        left: { style: "thin" },
        bottom: { style: "thin" },
        right: { style: "thin" },
      };
    });
  });

  worksheet.views = [{ state: "frozen", ySplit: ligneEntete }];

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `Demande_${nomFichier(demande)}.xlsx`;
  link.click();
  URL.revokeObjectURL(url);
}
