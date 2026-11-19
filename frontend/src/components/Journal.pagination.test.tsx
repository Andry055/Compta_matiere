// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { Journal } from "./Journal";
import type { EntreeRecord } from "../lib/movements";

const appels = vi.hoisted(() => ({
  fetchEntrees: vi.fn(),
  fetchSorties: vi.fn(),
  fetchMaterialsOrThrow: vi.fn(),
  fetchEntreesDetail: vi.fn(),
}));

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return { ...actual, ...appels };
});

afterEach(cleanup);

beforeEach(() => {
  localStorage.clear();
  appels.fetchEntrees.mockReset();
  appels.fetchSorties.mockReset();
  appels.fetchMaterialsOrThrow.mockReset();
  appels.fetchEntreesDetail.mockReset();
  appels.fetchSorties.mockResolvedValue([]);
  appels.fetchMaterialsOrThrow.mockResolvedValue([]);
  appels.fetchEntreesDetail.mockResolvedValue({ echec: null } as any);
});

/** Entrée validée, une ligne d'article : une écriture dans le registre. */
function entree(index: number): EntreeRecord {
  const reference = `ENT-2026-${String(index).padStart(4, "0")}`;
  return {
    id: `entree-${index}`,
    reference,
    statut: "Validée",
    dateEntree: "2026-02-10",
    fournisseur: "Fournisseur A",
    materiel: `Article ${index}`,
    categorie: "Informatique",
    quantite: 1,
    total: 100 * index,
    admin: {} as any,
    documents: [] as any,
    signatures: {
      depositaire: "2026-02-10T10:00:00",
      chefService1: "2026-02-10T11:00:00",
      chefService2: "2026-02-10T12:00:00",
    } as any,
    lignes: [
      {
        numeroOrdre: index,
        designation: `Article ${index}`,
        photos: [],
        prixUnitaire: 100 * index,
        montant: 100 * index,
        quantite: 1,
        espece: "Informatique",
        nomenclature: `INFO-${index}`,
      } as any,
    ],
  } as unknown as EntreeRecord;
}

describe("Journal comptable — pagination par 5", () => {
  it("n'affiche que 5 écritures puis passe à la page suivante", async () => {
    appels.fetchEntrees.mockResolvedValue(
      Array.from({ length: 12 }, (_, i) => entree(i + 1))
    );

    render(<Journal />);

    expect(
      await screen.findByText(/Écritures 1 à 5 sur 12/)
    ).toBeInTheDocument();
    expect(screen.getByText(/Page/)).toBeInTheDocument();

    // 5 lignes seulement sur les 12 du registre.
    expect(screen.getAllByRole("button", { name: /Détails/ })).toHaveLength(5);
    expect(screen.queryByText("Article 6")).not.toBeInTheDocument();

    const pager = screen.getByRole("navigation", {
      name: "Pagination du registre",
    });
    fireEvent.click(within(pager).getByRole("button", { name: /Page suivante/ }));

    expect(
      await screen.findByText(/Écritures 6 à 10 sur 12/)
    ).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: /Détails/ })).toHaveLength(5);
    expect(screen.getByText("Article 6")).toBeInTheDocument();
    expect(screen.queryByText("Article 1")).not.toBeInTheDocument();

    fireEvent.click(within(pager).getByRole("button", { name: /Page suivante/ }));

    expect(
      await screen.findByText(/Écritures 11 à 12 sur 12/)
    ).toBeInTheDocument();
    const restants = screen.getAllByRole("button", { name: /Détails/ });
    expect(restants).toHaveLength(2);
    expect(screen.getByText("Article 11")).toBeInTheDocument();
    expect(screen.queryByText("Article 6")).not.toBeInTheDocument();
  });

  it("ne montre aucune commande de page quand tout tient sur une page", async () => {
    appels.fetchEntrees.mockResolvedValue([entree(1), entree(2)]);

    render(<Journal />);

    expect(await screen.findByText(/Écritures 1 à 2 sur 2/)).toBeInTheDocument();
    expect(
      screen.queryByRole("navigation", { name: "Pagination du registre" })
    ).not.toBeInTheDocument();
  });
});
