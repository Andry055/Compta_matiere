// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { Journal } from "./Journal";
import type { SortieRecord } from "../lib/movements";

const appels = vi.hoisted(() => ({
  fetchEntrees: vi.fn(),
  fetchSorties: vi.fn(),
  fetchMaterialsOrThrow: vi.fn(),
  fetchEntreesDetail: vi.fn(),
  fetchSortieParDocumentId: vi.fn(),
  genererPdfBonSortie: vi.fn(),
}));

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return { ...actual, ...appels };
});

vi.mock("../lib/bonSortieDocument", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/bonSortieDocument")>();
  return { ...actual, genererPdfBonSortie: appels.genererPdfBonSortie };
});

afterEach(cleanup);

const SORTIE: SortieRecord = {
  id: "sortie-doc-8",
  reference: "SOR-2026-008",
  dateSortie: "2026-11-11",
  materiel: "KIA",
  categorie: "Véhicule",
  quantite: 1,
  serviceDemandeur: "Direction Logistique",
  direction: "Direction Logistique",
  beneficiaire: "Andriamanpianina Fara",
  responsable: "Razafindrakoto Tojo",
  statut: "Validée",
  justificatif: "DEM-2026-008",
  documents: [],
  magasinier_signed: true,
  depositaire_signed: true,
  logistique_signed: true,
  signataireMagasinier: "Andriamanpianina Fara",
  signataireDepositaire: "Rakotomalala Hery",
  signataireLogistique: "Razafindrakoto Tojo",
  dateSignatureMagasinier: "2026-11-09T08:00:00.000Z",
  dateSignatureDepositaire: "2026-11-09T09:00:00.000Z",
  dateSignatureLogistique: "2026-11-11T10:00:00.000Z",
  dateRemise: "2026-11-11",
  detenteurNom: "Andriamanpianina Fara",
  detenteurFonction: "Chef de service",
  lignes: [
    {
      documentId: "ligne-1",
      designation: "KIA",
      quantite: 1,
      valeurUnitaire: 10_000_000,
      montant: 10_000_000,
      etat: "Neuf",
      numeroLogistique: "LOG-0008",
    },
  ],
};

beforeEach(() => {
  localStorage.clear();
  Object.values(appels).forEach((fn) => fn.mockReset());
  appels.fetchEntrees.mockResolvedValue([]);
  appels.fetchSorties.mockResolvedValue([SORTIE]);
  appels.fetchMaterialsOrThrow.mockResolvedValue([]);
  appels.fetchEntreesDetail.mockResolvedValue({ echec: null });
  appels.fetchSortieParDocumentId.mockResolvedValue(SORTIE);
  appels.genererPdfBonSortie.mockResolvedValue(undefined);
});

describe("Journal comptable — Bon de sortie", () => {
  it("télécharge directement le bon de sortie depuis la base (comme l'ordre d'entrée)", async () => {
    render(<Journal />);

    const bouton = await screen.findByRole("button", {
      name: /Télécharger le Bon de sortie en PDF/,
    });
    expect(bouton).toBeEnabled();

    fireEvent.click(bouton);

    await waitFor(() =>
      expect(appels.fetchSortieParDocumentId).toHaveBeenCalledWith("sortie-doc-8")
    );
    await waitFor(() =>
      expect(appels.genererPdfBonSortie).toHaveBeenCalledTimes(1)
    );

    const bon = appels.genererPdfBonSortie.mock.calls[0][0];
    expect(bon.reference).toBe("SOR-2026-008");
    expect(bon.justificatif).toBe("DEM-2026-008");
    expect(bon.totalMontant).toBe(10_000_000);
    expect(bon.signataires.map((s: { nom: string }) => s.nom)).toEqual([
      "Andriamanpianina Fara",
      "Rakotomalala Hery",
      "Razafindrakoto Tojo",
    ]);
    // Téléchargement direct : aucune modale d'aperçu.
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("n'ouvre aucun PDF quand l'ordre de sortie est absent de la base", async () => {
    appels.fetchSortieParDocumentId.mockResolvedValue(null);
    render(<Journal />);

    fireEvent.click(
      await screen.findByRole("button", {
        name: /Télécharger le Bon de sortie en PDF/,
      })
    );

    await waitFor(() => expect(appels.fetchSortieParDocumentId).toHaveBeenCalled());
    expect(appels.genererPdfBonSortie).not.toHaveBeenCalled();
  });
});
