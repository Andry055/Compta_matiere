// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MovementDetailModal } from "./MovementDetailModal";
import type { EntreeRecord } from "../lib/movements";

const { rafraichirMock } = vi.hoisted(() => ({
  rafraichirMock: vi.fn(async (r: EntreeRecord) => r),
}));

vi.mock("../lib/arriveesDirection", () => ({
  rafraichirArrivee: rafraichirMock,
}));

// Arrivée issue d'une demande validée (3/3 signatures côté serveur).
const arrivee: EntreeRecord = {
  id: "demande-arrivee-sortie-1",
  reference: "DEM-2026-006",
  dateEntree: "2026-11-06",
  materiel: "Table",
  categorie: "Mobilier",
  quantite: 1,
  fournisseur: "Demande validée — à réceptionner",
  numeroFacture: "",
  direction: "Direction des Ressources Humaines",
  service: "Service Gestion Personnel",
  statut: "Validée",
  responsable: "Tolotra Randria",
  detenteur: "Rakotomalala Hery",
  documents: [],
  origine: { type: "sortie", id: "sortie-1" },
  signatures: {
    depositaire: "2026-11-05T08:00:00.000Z",
    chefService1: "2026-11-05T09:00:00.000Z",
    chefService2: "2026-11-06T10:00:00.000Z",
  },
  signataires: {
    depositaire: "Rakotomalala Hery",
    chefService1: "Magasinier central",
    chefService2: "Chef logistique",
  },
};

afterEach(cleanup);
beforeEach(() => {
  rafraichirMock.mockClear();
});

describe("Détail d'une réception — signatures et responsable", () => {
  it("affiche le détenteur comme responsable et les rôles du PDF", () => {
    render(
      <MovementDetailModal
        open
        type="entree"
        entree={arrivee}
        onClose={() => {}}
      />
    );

    // Le détenteur remplace le demandeur dans la case « Responsable ».
    const responsable = screen.getByText("Responsable").parentElement;
    expect(responsable?.textContent).toContain("Rakotomalala Hery");
    expect(screen.queryByText("Chef de service 1")).toBeNull();
    expect(screen.queryByText("Chef de service 2")).toBeNull();
    expect(screen.getAllByText("Magasinier").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Chef logistique").length).toBeGreaterThan(0);
  });

  it("affiche les trois cases de signature de l'Ordre d'entrée", () => {
    render(
      <MovementDetailModal
        open
        type="entree"
        entree={arrivee}
        initialTab="signatures"
        onClose={() => {}}
      />
    );

    expect(screen.getByText("Dépositaire du service")).toBeTruthy();
    expect(screen.getByText("Magasinier")).toBeTruthy();
    expect(screen.getByText("Chef logistique")).toBeTruthy();
    expect(screen.queryByText(/Chef de service/)).toBeNull();
    expect(screen.getAllByText("Signé").length).toBe(3);
  });
});
