// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { MiniJournalDirection } from "./MiniJournalDirection";
import type { User } from "../App";
import type { EntreeRecord } from "../lib/movements";

const appels = vi.hoisted(() => ({
  fetchAllSortiesOrThrow: vi.fn(),
  fetchEntreesDetail: vi.fn(),
  fetchEntreeParId: vi.fn(),
  fetchTransferts: vi.fn(),
  fetchDirections: vi.fn(),
  fetchRemisesDetenteurs: vi.fn(),
}));

vi.mock("../lib/api", () => ({ ...appels }));

afterEach(cleanup);

const user: User = {
  id: "u1",
  name: "Marie RAKOTO",
  email: "marie.rakoto@mtefop.gov.mg",
  role: "magasinier",
  department: "DAF - Service Comptabilité Matière",
  permissions: [],
};

/** Entrée validée : la pagination porte sur les arrivées de la direction. */
function entree(index: number): EntreeRecord {
  return {
    id: `entree-${index}`,
    reference: `ENT-2026-${String(index).padStart(4, "0")}`,
    dateEntree: "2026-11-01",
    materiel: `Article ${index}`,
    categorie: "Informatique",
    quantite: 1,
    fournisseur: "Fournisseur A",
    numeroFacture: "",
    direction: "DAF",
    service: "Service Comptabilité Matière",
    statut: "Validée",
    responsable: "",
    documents: [],
    total: index * 1000,
    signatures: {
      depositaire: "2026-11-01T10:00:00",
      chefService1: "2026-11-01T11:00:00",
      chefService2: "2026-11-01T12:00:00",
    },
  } as EntreeRecord;
}

beforeEach(() => {
  appels.fetchAllSortiesOrThrow.mockReset().mockResolvedValue([]);
  appels.fetchTransferts.mockReset().mockResolvedValue([]);
  appels.fetchDirections.mockReset().mockResolvedValue([]);
  appels.fetchRemisesDetenteurs.mockReset().mockResolvedValue([]);
  appels.fetchEntreesDetail
    .mockReset()
    .mockResolvedValue({
      ok: true,
      entrees: Array.from({ length: 12 }, (_, i) => entree(i + 1)),
    });
});

describe("Mini-journal de direction — pagination par 5", () => {
  it("affiche 5 arrivées par page et permet de changer de page", async () => {
    render(<MiniJournalDirection user={user} />);

    expect(await screen.findByText(/Lignes 1 à 5 sur 12/)).toBeInTheDocument();
    expect(screen.getByText("ENT-2026-0001")).toBeInTheDocument();
    expect(screen.getByText("ENT-2026-0005")).toBeInTheDocument();
    expect(screen.queryByText("ENT-2026-0006")).toBeNull();

    const nav = screen.getByRole("navigation", {
      name: /Pagination des arrivées/i,
    });
    fireEvent.click(within(nav).getByRole("button", { name: /Page suivante/ }));

    expect(await screen.findByText(/Lignes 6 à 10 sur 12/)).toBeInTheDocument();
    expect(screen.getByText("ENT-2026-0006")).toBeInTheDocument();
    expect(screen.getByText("ENT-2026-0010")).toBeInTheDocument();
    expect(screen.queryByText("ENT-2026-0001")).toBeNull();

    fireEvent.click(within(nav).getByRole("button", { name: /Page suivante/ }));

    expect(await screen.findByText(/Lignes 11 à 12 sur 12/)).toBeInTheDocument();
    expect(screen.getByText("ENT-2026-0012")).toBeInTheDocument();
    expect(screen.queryByText("ENT-2026-0006")).toBeNull();
  });
});
