import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import ExcelJS from "exceljs";

/**
 * Exports PDF / Excel de tableaux (rapports, mini-journal…).
 *
 * Les deux générateurs reçoivent UNIQUEMENT des lignes déjà construites depuis
 * les données serveur : aucune donnée de démonstration n'est ajoutée ici.
 */
export interface TableauExport {
  /** Titre imprimé en tête de document. */
  titre: string;
  /** Ligne de contexte (nombre de lignes, périmètre, date d'édition). */
  sousTitre?: string;
  /** En-têtes de colonnes, dans l'ordre des valeurs de `lignes`. */
  colonnes: string[];
  /** Cellules du tableau, une entrée = une ligne. */
  lignes: Array<Array<string | number>>;
  /** Nom du fichier sans extension (la date est ajoutée par le générateur). */
  nomFichier: string;
}

/** Remplace les caractères que l'Helvetica de jsPDF ne sait pas rendre. */
function textePdf(value: string): string {
  return value
    .replace(/\u202f|\u00a0/g, " ")
    .replace(/[→↓↑⇐⇒]/g, "-")
    .replace(/✓/g, "OK")
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'");
}

function dateFr(value?: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("fr-FR");
}

/** Télécharge un blob sans dépendance supplémentaire. */
function telecharger(blob: Blob, nomFichier: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = nomFichier;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function genererPdfTableau(tableau: TableauExport): void {
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "landscape" });
  const largeur = doc.internal.pageSize.getWidth();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text(textePdf(tableau.titre), largeur / 2, 18, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  const sousTitre =
    tableau.sousTitre ||
    `${tableau.lignes.length} ligne(s) — édité le ${dateFr(
      new Date().toISOString().slice(0, 10)
    )}`;
  doc.text(textePdf(sousTitre), largeur / 2, 25, { align: "center" });

  autoTable(doc, {
    startY: 32,
    head: [tableau.colonnes.map(textePdf)],
    body: tableau.lignes.map((ligne) =>
      ligne.map((cellule) =>
        typeof cellule === "string" ? textePdf(cellule) : cellule
      )
    ),
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 7,
      cellPadding: 1.4,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: [30, 58, 138],
      textColor: [255, 255, 255],
      fontStyle: "bold",
    },
    alternateRowStyles: { fillColor: [245, 247, 250] },
    margin: { left: 8, right: 8 },
  });

  const nom = `${tableau.nomFichier}_${new Date().toISOString().slice(0, 10)}.pdf`;
  doc.save(nom);
}

export async function genererExcelTableau(
  tableau: TableauExport
): Promise<void> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "ComptaMatière";
  workbook.created = new Date();

  // Excel limite le nom d'onglet à 31 caractères.
  const worksheet = workbook.addWorksheet(tableau.titre.slice(0, 31));

  worksheet.mergeCells(1, 1, 1, Math.max(1, tableau.colonnes.length));
  const cellulesTitre = worksheet.getCell(1, 1);
  cellulesTitre.value = tableau.titre;
  cellulesTitre.font = { bold: true, size: 14 };
  cellulesTitre.alignment = { horizontal: "center" };

  worksheet.mergeCells(2, 1, 2, Math.max(1, tableau.colonnes.length));
  const cellulesSousTitre = worksheet.getCell(2, 1);
  cellulesSousTitre.value =
    tableau.sousTitre ||
    `${tableau.lignes.length} ligne(s) — édité le ${dateFr(
      new Date().toISOString().slice(0, 10)
    )}`;
  cellulesSousTitre.font = { italic: true, size: 10, color: { argb: "FF555555" } };
  cellulesSousTitre.alignment = { horizontal: "center" };

  const ligneEntetes = worksheet.addRow(tableau.colonnes);
  ligneEntetes.eachCell((cell) => {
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

  tableau.lignes.forEach((values) => {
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

  // Largeur lisible : la première colonne (référence/indicateur) un peu plus
  // large, les autres réparties sur la longueur des en-têtes.
  worksheet.columns = tableau.colonnes.map((colonne, index) => ({
    width: index === 0 ? 24 : Math.min(42, Math.max(12, colonne.length + 6)),
  }));

  worksheet.autoFilter = {
    from: { row: 3, column: 1 },
    to: { row: 3, column: Math.max(1, tableau.colonnes.length) },
  };
  worksheet.views = [{ state: "frozen", ySplit: 3 }];

  const buffer = await workbook.xlsx.writeBuffer();
  telecharger(
    new Blob([buffer], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    }),
    `${tableau.nomFichier}_${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}
