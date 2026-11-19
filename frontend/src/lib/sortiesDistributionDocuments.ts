import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";
import type { SortieRecord } from "./movements";

const TITRE = "SUIVI DES ORDRES DE DISTRIBUTION";
const COLONNES = [
  "N°",
  "Référence",
  "Date",
  "Direction",
  "Service demandeur",
  "Bénéficiaire",
  "Matériels",
  "Quantité totale",
  "Statut",
  "Signatures",
  "Justificatif",
];

export type LigneExportSortieDistribution = Array<string | number>;

function dateFr(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("fr-FR");
}

function textePdf(value: string): string {
  return value
    .replace(/\u202f|\u00a0/g, " ")
    .replace(/[→↓↑⇐⇒]/g, "-")
    .replace(/✓/g, "OK")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");
}

export function lignesExportSortiesDistribution(
  sorties: SortieRecord[]
): LigneExportSortieDistribution[] {
  return sorties.map((sortie, index) => {
    const materiels = sortie.lignes?.length
      ? sortie.lignes
          .map((ligne) => `${ligne.designation || "Matériel"} (x${Number(ligne.quantite) || 0})`)
          .join(", ")
      : sortie.materiel || "—";
    const quantite = sortie.lignes?.length
      ? sortie.lignes.reduce(
          (total, ligne) => total + (Number(ligne.quantite) || 0),
          0
        )
      : Number(sortie.quantite) || 0;
    const signatures = [
      `Magasinier ${sortie.magasinier_signed ? "signé" : "en attente"}`,
      `Dépositaire ${sortie.depositaire_signed ? "signé" : "en attente"}`,
      `Logistique ${sortie.logistique_signed ? "signé" : "en attente"}`,
    ].join(" · ");

    return [
      index + 1,
      sortie.reference || "—",
      dateFr(sortie.dateSortie),
      sortie.direction || "—",
      sortie.serviceDemandeur || "—",
      sortie.beneficiaire || "—",
      materiels,
      quantite,
      sortie.statut || "—",
      signatures,
      sortie.justificatif || "—",
    ];
  });
}

function sousTitre(sorties: SortieRecord[]): string {
  return `${sorties.length} ordre(s) — édité le ${new Date().toLocaleDateString("fr-FR")}`;
}

export function genererPdfSortiesDistribution(sorties: SortieRecord[]): void {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  const largeur = doc.internal.pageSize.getWidth();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(TITRE, largeur / 2, 18, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.text(textePdf(sousTitre(sorties)), largeur / 2, 25, { align: "center" });

  autoTable(doc, {
    startY: 32,
    head: [COLONNES],
    body: lignesExportSortiesDistribution(sorties).map((ligne) =>
      ligne.map((cellule) => (typeof cellule === "string" ? textePdf(cellule) : cellule))
    ),
    theme: "grid",
    styles: { font: "helvetica", fontSize: 6.5, cellPadding: 1.4, overflow: "linebreak" },
    headStyles: { fillColor: [30, 58, 138], textColor: [255, 255, 255] },
    columnStyles: {
      0: { cellWidth: 8 },
      1: { cellWidth: 22 },
      2: { cellWidth: 17 },
      3: { cellWidth: 25 },
      4: { cellWidth: 25 },
      5: { cellWidth: 20 },
      6: { cellWidth: 47 },
      7: { cellWidth: 15 },
      8: { cellWidth: 23 },
      9: { cellWidth: 47 },
      10: { cellWidth: 22 },
    },
    margin: { left: 8, right: 8 },
  });
  doc.save("Suivi_ordres_distribution.pdf");
}

export async function genererExcelSortiesDistribution(
  sorties: SortieRecord[]
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "ComptaMatiere";
  workbook.created = new Date();
  const worksheet = workbook.addWorksheet("Ordres de distribution", {
    pageSetup: { paperSize: 9, orientation: "landscape", fitToPage: true },
  });
  worksheet.columns = [
    { width: 7 },
    { width: 20 },
    { width: 14 },
    { width: 26 },
    { width: 26 },
    { width: 22 },
    { width: 48 },
    { width: 16 },
    { width: 23 },
    { width: 52 },
    { width: 24 },
  ];

  worksheet.mergeCells(1, 1, 1, COLONNES.length);
  worksheet.getCell(1, 1).value = TITRE;
  worksheet.getCell(1, 1).font = { bold: true, size: 15 };
  worksheet.getCell(1, 1).alignment = { horizontal: "center" };
  worksheet.mergeCells(2, 1, 2, COLONNES.length);
  worksheet.getCell(2, 1).value = sousTitre(sorties);
  worksheet.getCell(2, 1).alignment = { horizontal: "center" };
  const headerRow = worksheet.getRow(4);
  headerRow.values = COLONNES;
  headerRow.height = 30;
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

  lignesExportSortiesDistribution(sorties).forEach((values) => {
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
  worksheet.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4, column: COLONNES.length },
  };
  worksheet.views = [{ state: "frozen", ySplit: 4 }];

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "Suivi_ordres_distribution.xlsx";
  link.click();
  URL.revokeObjectURL(url);
}
