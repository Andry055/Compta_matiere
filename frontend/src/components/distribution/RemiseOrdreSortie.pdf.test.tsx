// @vitest-environment jsdom
//
// Remises : une remise déjà effectuée propose « Voir PDF » (aperçu dans un
// onglet) et « Version PDF » (téléchargement), en plus de l'impression.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

const pdf = vi.hoisted(() => ({ genererPdfBonSortie: vi.fn() }));

vi.mock("@/lib/bonSortieDocument", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/bonSortieDocument")>();
  return { ...actual, genererPdfBonSortie: pdf.genererPdfBonSortie };
});

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    remettreSortie: vi.fn(),
    rechargerSortie: vi.fn(async () => null),
  };
});

import { CarteOrdreRemise } from "./RemiseOrdreSortie";
import type { SortieRecord } from "@/lib/movements";

afterEach(() => {
  cleanup();
  pdf.genererPdfBonSortie.mockReset();
});

function remise(): SortieRecord {
  return {
    id: "sortie-9",
    reference: "SOR-2026-009",
    dateSortie: "2026-11-11",
    materiel: "Table ronde",
    categorie: "Mobilier",
    quantite: 1,
    serviceDemandeur: "—",
    direction: "Direction Logistique",
    beneficiaire: "—",
    responsable: "—",
    statut: "Remise effectuée",
    justificatif: "DEM-2026-009",
    documents: [],
    dateRemise: "2026-11-11",
    lignes: [
      {
        documentId: "l1",
        designation: "Table ronde",
        quantite: 1,
        etat: "bon",
      },
    ],
  } as unknown as SortieRecord;
}

describe("Remises — PDF du bon de sortie", () => {
  it("« Voir PDF » ouvre l'aperçu du bon signé", async () => {
    pdf.genererPdfBonSortie.mockResolvedValue(undefined);
    render(<CarteOrdreRemise sortie={remise()} lectureSeule />);

    fireEvent.click(screen.getByText("Voir PDF"));

    expect(pdf.genererPdfBonSortie).toHaveBeenCalledTimes(1);
    expect(pdf.genererPdfBonSortie.mock.calls[0][1]).toBe("preview");
    expect(pdf.genererPdfBonSortie.mock.calls[0][0]).toMatchObject({
      reference: "SOR-2026-009",
    });
  });

  it("« Version PDF » télécharge le fichier", async () => {
    pdf.genererPdfBonSortie.mockResolvedValue(undefined);
    render(<CarteOrdreRemise sortie={remise()} lectureSeule />);

    fireEvent.click(screen.getByText("Version PDF"));

    expect(pdf.genererPdfBonSortie).toHaveBeenCalledTimes(1);
    expect(pdf.genererPdfBonSortie.mock.calls[0][1]).toBe("download");
  });

  it("un échec de génération est signalé, sans casser la carte", async () => {
    pdf.genererPdfBonSortie.mockRejectedValue(new Error("boom"));
    render(<CarteOrdreRemise sortie={remise()} lectureSeule />);

    fireEvent.click(screen.getByText("Version PDF"));

    expect(
      await screen.findByText("Impossible de générer le bon de sortie.")
    ).toBeTruthy();
  });
});
