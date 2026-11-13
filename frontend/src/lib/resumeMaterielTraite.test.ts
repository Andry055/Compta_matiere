import { describe, expect, it } from "vitest";
import { resumerMaterielTraite } from "./resumeMaterielTraite";
import type { SortieRecord } from "./movements";

function sortie(overrides: Partial<SortieRecord> = {}): SortieRecord {
  return {
    id: "S1",
    reference: "SOR-2026-001",
    dateSortie: "2026-10-18",
    materiel: "Tapis",
    categorie: "—",
    quantite: 3,
    serviceDemandeur: "Service Informatique",
    direction: "Direction Informatique",
    beneficiaire: "Ex",
    responsable: "—",
    statut: "En préparation",
    magasinier_signed: true,
    justificatif: "BL-2026-42",
    documents: [],
    ...overrides,
  } as SortieRecord;
}

describe("resumerMaterielTraite", () => {
  it("agrège les lignes par désignation et trie par quantité décroissante", () => {
    const resume = resumerMaterielTraite([
      sortie({
        id: "S1",
        lignes: [
          { documentId: "S1-l1", designation: "Tapis rouge", quantite: 2 },
          { documentId: "S1-l2", designation: "Chaise", quantite: 5 },
        ],
      }),
      sortie({
        id: "S2",
        lignes: [
          { documentId: "S2-l1", designation: "  tapis ROUGE ", quantite: 1 },
        ],
      }),
    ]);

    expect(resume.ordres).toBe(2);
    expect(resume.quantiteTotale).toBe(8);
    expect(resume.materiels).toEqual([
      { designation: "Chaise", quantite: 5, ordres: 1 },
      { designation: "Tapis rouge", quantite: 3, ordres: 2 },
    ]);
  });

  it("retombe sur materiel/quantite quand l'ordre n'a pas de lignes", () => {
    const resume = resumerMaterielTraite([sortie({ id: "S3" })]);

    expect(resume).toEqual({
      ordres: 1,
      quantiteTotale: 3,
      materiels: [{ designation: "Tapis", quantite: 3, ordres: 1 }],
    });
  });

  it("renvoie un résumé vide sans ordre", () => {
    expect(resumerMaterielTraite([])).toEqual({
      ordres: 0,
      quantiteTotale: 0,
      materiels: [],
    });
  });
});
