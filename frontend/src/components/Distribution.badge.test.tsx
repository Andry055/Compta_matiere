// @vitest-environment jsdom
//
// Badge de l'onglet « Ordres de sortie » de la page Dépositaire : le nombre
// affiché est celui des ordres en attente de SA signature (compteur serveur
// filtré partagé avec le menu), et il n'apparaît pas pour les autres rôles.
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Distribution } from "./Distribution";

const role = vi.hoisted(() => ({ courant: "depositaire" }));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    fetchSessionRole: vi.fn(async () => ({
      id: 7,
      documentId: "u-7",
      username: "Test",
      email: "test@example.mg",
      department: null,
      fonction: null,
      role: { id: 2, type: role.courant, name: role.courant },
    })),
  };
});

// Compteur serveur : 3 ordres attendent la signature du dépositaire.
vi.mock("@/lib/sortiesActionsStore", () => {
  const state = {
    sorties: null,
    totalEnPreparation: 0,
    totalASignerDepositaire: 3,
    totalAAutoriser: null,
    alertes: [],
    alertesAutorisation: [],
    loading: false,
    error: false,
  };
  return {
    sortiesActionsStore: {
      subscribe: (abonne: (etat: typeof state) => void) => {
        abonne(state);
        return () => {};
      },
      acquire: () => () => {},
      refresh: vi.fn(async () => {}),
      getState: () => state,
    },
  };
});

vi.mock("../lib/useMaterialsLive", () => ({
  useMaterialsLive: () => ({
    materials: [],
    isLoading: false,
    isInitialError: false,
    isRefreshing: false,
    messageErreur: null,
    derniereSync: new Date().toISOString(),
    changementsQuantite: {},
    refresh: vi.fn(),
  }),
}));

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

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

beforeEach(() => {
  role.courant = "depositaire";
});

afterEach(cleanup);

describe("Distribution — badge « Ordres de sortie » du dépositaire", () => {
  it("affiche le nombre d'ordres en attente de la signature du dépositaire", async () => {
    render(<Distribution />);

    const compteur = await screen.findByLabelText(
      /3 ordre\(s\) de sortie en attente de votre signature/
    );
    expect(compteur.textContent).toBe("3");
  });

  it("n'affiche pas ce compteur pour un autre rôle", async () => {
    role.courant = "comptable";
    render(<Distribution />);

    const onglet = await screen.findByRole("tab", { name: /Ordres de sortie/ });
    expect(onglet.textContent).not.toContain("3");
    expect(
      within(onglet).queryByLabelText(/en attente de votre signature/)
    ).toBeNull();
  });
});
