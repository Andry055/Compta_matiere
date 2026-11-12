import { describe, expect, it } from "vitest";
import type { SortieRecord } from "./movements";
import { lignesExportSortiesDistribution } from "./sortiesDistributionDocuments";

function sortie(overrides: Partial<SortieRecord> = {}): SortieRecord {
  return {
    id: "sortie-1",
    reference: "SOR-2026-001",
    dateSortie: "2026-11-06",
    materiel: "Ordinateur, Écran",
    categorie: "Informatique",
    quantite: 3,
    serviceDemandeur: "Service Informatique",
    direction: "Direction Informatique",
    beneficiaire: "Mme Exemple",
    responsable: "Responsable",
    statut: "En préparation",
    magasinier_signed: true,
    depositaire_signed: false,
    logistique_signed: false,
    justificatif: "BL-2026-001",
    documents: [],
    lignes: [
      { designation: "Ordinateur", quantite: 2 },
      { designation: "Écran", quantite: 1 },
    ],
    ...overrides,
  } as SortieRecord;
}

describe("exports de la liste des ordres de distribution", () => {
  it("prépare un récapitulatif fidèle aux ordres chargés depuis le serveur", () => {
    const row = lignesExportSortiesDistribution([sortie()])[0];

    expect(row[1]).toBe("SOR-2026-001");
    expect(row[3]).toBe("Direction Informatique");
    expect(row[4]).toBe("Service Informatique");
    expect(row[6]).toBe("Ordinateur (x2), Écran (x1)");
    expect(row[7]).toBe(3);
    expect(row[8]).toBe("En préparation");
    expect(row[9]).toBe(
      "Magasinier signé · Dépositaire en attente · Logistique en attente"
    );
    expect(row[10]).toBe("BL-2026-001");
  });

  it("fonctionne aussi pour les sorties sans détail de lignes", () => {
    const row = lignesExportSortiesDistribution([
      sortie({ lignes: undefined, materiel: "Chaise", quantite: 4 }),
    ])[0];

    expect(row[6]).toBe("Chaise");
    expect(row[7]).toBe(4);
  });
});
