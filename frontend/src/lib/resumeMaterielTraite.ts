import type { SortieRecord } from "./movements";

/** Une ligne du résumé : un matériel et la quantité totale traitée. */
export interface LigneResumeMateriel {
  designation: string;
  quantite: number;
  /** Nombre d'ordres de sortie distincts contenant ce matériel. */
  ordres: number;
}

export interface ResumeMaterielTraite {
  /** Nombre d'ordres de sortie pris en compte. */
  ordres: number;
  /** Somme des quantités de toutes les lignes. */
  quantiteTotale: number;
  /** Matériels agrégés, du plus volumineux au plus petit. */
  materiels: LigneResumeMateriel[];
}

function cleDesignation(designation: string): string {
  return designation.trim().toLocaleLowerCase("fr-FR");
}

function quantiteValide(valeur: number | null | undefined): number {
  return typeof valeur === "number" && Number.isFinite(valeur) ? valeur : 0;
}

/**
 * Résume le matériel effectivement traité par le magasinier sur une liste
 * d'ordres (onglet « Déjà traités »).
 *
 * Les quantités viennent des lignes de l'ordre ; un relevé sans lignes
 * peuplées retombe sur les champs `materiel` / `quantite` du mouvement. Les
 * désignations identiques (casse et espaces ignorés) sont regroupées.
 */
export function resumerMaterielTraite(
  sorties: SortieRecord[]
): ResumeMaterielTraite {
  const parMateriel = new Map<
    string,
    { designation: string; quantite: number; ordres: Set<string> }
  >();
  let quantiteTotale = 0;

  for (const sortie of sorties) {
    const lignes =
      sortie.lignes && sortie.lignes.length > 0
        ? sortie.lignes
        : [{ designation: sortie.materiel, quantite: sortie.quantite }];

    for (const ligne of lignes) {
      const designation =
        (ligne.designation || sortie.materiel || "").trim() || "Matériel non précisé";
      const quantite = quantiteValide(ligne.quantite);
      const cle = cleDesignation(designation);

      const existant = parMateriel.get(cle) ?? {
        designation,
        quantite: 0,
        ordres: new Set<string>(),
      };
      existant.quantite += quantite;
      existant.ordres.add(sortie.id);
      parMateriel.set(cle, existant);

      quantiteTotale += quantite;
    }
  }

  const materiels = [...parMateriel.values()]
    .map(({ designation, quantite, ordres }) => ({
      designation,
      quantite,
      ordres: ordres.size,
    }))
    .sort(
      (a, b) =>
        b.quantite - a.quantite || a.designation.localeCompare(b.designation, "fr")
    );

  return { ordres: sorties.length, quantiteTotale, materiels };
}
