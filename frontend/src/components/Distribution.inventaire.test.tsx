// @vitest-environment jsdom
//
// Inventaire de la page Distribution : la recherche, le compteur et les
// colonnes affichées doivent porter sur les fiches RÉELLEMENT lues en base
// (GET /api/materials), et non sur une liste de démonstration.
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { Distribution } from "./Distribution";

vi.mock("../lib/useSortiesLive", () => ({
  useSortiesLive: () => ({
    sorties: [],
    isLoading: false,
    isInitialError: false,
    isRefreshing: false,
    messageErreur: null,
    derniereSync: new Date(),
    totalEnPreparation: 0,
    alertes: [],
    refresh: vi.fn(),
  }),
}));

vi.mock("../lib/useMaterialsLive", () => ({
  useMaterialsLive: () => ({
    materials: [
      {
        documentId: "mat-1",
        designation: "Borne WiFi Ubiquiti UniFi",
        categorie: "Réseau",
        nomenclature: "BW-2024-001",
        valeurUnitaire: 1_600_000,
        quantiteStock: 2,
        statut: "en_stock",
        photos: [],
      },
      {
        documentId: "mat-2",
        designation: "Bureau top",
        categorie: "Mobilier",
        nomenclature: "BT-77",
        valeurUnitaire: 450_000,
        quantiteStock: 4,
        statut: "en_stock",
        photos: [],
      },
      {
        documentId: "mat-3",
        designation: "Imprimante Canon",
        categorie: "Bureautique",
        valeurUnitaire: 900_000,
        quantiteStock: 1,
        statut: "maintenance",
        photos: [],
      },
    ],
    isLoading: false,
    isInitialError: false,
    isRefreshing: false,
    messageErreur: null,
    derniereSync: new Date("2026-11-09T10:30:00"),
    changementsQuantite: [],
    refresh: vi.fn(),
  }),
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return {
    ...actual,
    fetchSessionRole: vi.fn(async () => ({
      id: 7,
      documentId: "u-7",
      username: "Rakotomalala Hery",
      email: "hery@example.mg",
      department: null,
      fonction: null,
      role: { id: 2, type: "depositaire", name: "Dépositaire par service" },
    })),
  };
});

vi.mock("sonner", () => ({
  toast: { info: vi.fn(), success: vi.fn(), error: vi.fn() },
}));

afterEach(cleanup);

describe("Distribution — inventaire relié à la base", () => {
  it("la recherche filtre les fiches de stock lues au serveur", async () => {
    render(<Distribution />);

    expect(await screen.findByText("Borne WiFi Ubiquiti UniFi")).toBeTruthy();
    expect(screen.getByText("Bureau top")).toBeTruthy();
    expect(screen.getByText("Imprimante Canon")).toBeTruthy();

    fireEvent.change(
      screen.getByPlaceholderText(/Rechercher par désignation/i),
      { target: { value: "borne" } },
    );

    expect(screen.getByText("Borne WiFi Ubiquiti UniFi")).toBeTruthy();
    expect(screen.queryByText("Bureau top")).toBeNull();
    expect(screen.queryByText("Imprimante Canon")).toBeNull();
    const compteur = screen.getByText(/matériau\(s\) affiché\(s\)/i);
    expect(compteur.textContent).toContain("1 matériau(s) affiché(s)");
    expect(compteur.textContent).toContain("sur 3 au total");
  });

  it("affiche la nomenclature et le statut réels de la fiche matériel", async () => {
    render(<Distribution />);

    expect(await screen.findByText("BW-2024-001")).toBeTruthy();
    expect(screen.getByText("BT-77")).toBeTruthy();
    expect(screen.getByText("Maintenance")).toBeTruthy();
  });

  it("réinitialise les filtres et réaffiche tout le stock", async () => {
    render(<Distribution />);
    await screen.findByText("Bureau top");

    fireEvent.change(
      screen.getByPlaceholderText(/Rechercher par désignation/i),
      { target: { value: "introuvable" } },
    );
    expect(
      screen.getByText("Aucun matériel ne correspond à votre recherche."),
    ).toBeTruthy();

    fireEvent.click(
      screen.getByRole("button", { name: /Réinitialiser les filtres/i }),
    );
    expect(screen.getByText("Bureau top")).toBeTruthy();
    expect(screen.getByText("Borne WiFi Ubiquiti UniFi")).toBeTruthy();
  });

  it("le bouton « Détails » ouvre la fiche matériel lue en base", async () => {
    render(<Distribution />);
    await screen.findByText("Bureau top");

    fireEvent.click(
      screen.getAllByRole("button", { name: /Détails/i })[0],
    );

    const dialogue = await screen.findByRole("dialog");
    expect(within(dialogue).getByText("Détails du matériel")).toBeTruthy();
    expect(
      within(dialogue).getByText("Borne WiFi Ubiquiti UniFi"),
    ).toBeTruthy();
    expect(within(dialogue).getByText("BW-2024-001")).toBeTruthy();
    expect(within(dialogue).getByText("Réseau")).toBeTruthy();
    expect(within(dialogue).getByText("Référence fiche")).toBeTruthy();
  });
});
