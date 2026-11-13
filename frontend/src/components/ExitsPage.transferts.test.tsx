// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { ExitsPage } from "./ExitsPage";
import type { User } from "../App";
import type { SortieRecord } from "../lib/movements";
import type { TransfertRecord } from "../lib/transferts";

const { fetchSortiesMock, fetchTransfertsMock, fetchDirectionsMock } = vi.hoisted(
  () => ({
    fetchSortiesMock: vi.fn(),
    fetchTransfertsMock: vi.fn(),
    fetchDirectionsMock: vi.fn(),
  })
);

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return {
    ...actual,
    fetchSorties: fetchSortiesMock,
    fetchTransferts: fetchTransfertsMock,
    fetchDirections: fetchDirectionsMock,
  };
});

vi.mock("./MovementDetailModal", () => ({
  MovementDetailModal: () => null,
}));

vi.mock("./TransfertDetailModal", () => ({
  TransfertDetailModal: ({ transfert }: { transfert: TransfertRecord | null }) =>
    transfert ? <div data-testid="detail-transfert">{transfert.reference}</div> : null,
}));

const demandeur: User = {
  id: "d1",
  name: "Randriamampionona Tolotra",
  email: "tolotra.randria@mtefop.gov.mg",
  role: "demandeur",
  department: "DRH - Service Gestion Personnel",
  permissions: [],
};

const sortie: SortieRecord = {
  id: "s1",
  reference: "SOR-2026-001",
  dateSortie: "2026-11-08",
  materiel: "Chaise",
  categorie: "Mobilier",
  quantite: 1,
  serviceDemandeur: "Service Gestion Personnel",
  direction: "Direction des Ressources Humaines",
  beneficiaire: "Randriamampionona Tolotra",
  responsable: "Randriamampionona Tolotra",
  statut: "Validée",
  justificatif: "",
  documents: [],
};

function transfert(partiel: Partial<TransfertRecord>): TransfertRecord {
  return {
    id: "TRF-2026-004",
    reference: "TRF-2026-004",
    qrToken: "TRF-2026-004",
    date: "2026-11-10",
    direction: "Direction des Ressources Humaines",
    directionDestinataire: "Direction Financière",
    serviceSource: "Service Gestion Personnel",
    serviceDestinataire: "",
    materiel: "Table",
    materielReference: "",
    quantite: 2,
    motif: "Réaffectation",
    observation: "",
    createur: "Randriamampionona Tolotra",
    createurEmail: "tolotra.randria@mtefop.gov.mg",
    responsables: {
      responsableTransfert: "Randriamampionona Tolotra",
      depositaire: "",
    },
    validations: {},
    statut: "En attente",
    historique: [],
    ...partiel,
  };
}

afterEach(cleanup);
beforeEach(() => {
  fetchSortiesMock.mockReset();
  fetchTransfertsMock.mockReset();
  fetchDirectionsMock.mockReset();
  fetchSortiesMock.mockResolvedValue([sortie]);
  fetchTransfertsMock.mockResolvedValue([
    transfert({}),
    transfert({
      id: "TRF-2026-005",
      reference: "TRF-2026-005",
      direction: "Direction Logistique",
      directionDestinataire: "Direction Informatique",
    }),
  ]);
  fetchDirectionsMock.mockResolvedValue([
    { documentId: "d-rh", nom: "Direction des Ressources Humaines", abbreviation: "DRH" },
    { documentId: "d-log", nom: "Direction Logistique", abbreviation: "DLOG" },
  ]);
});

describe("Page Sorties du Demandeur — transferts de la direction", () => {
  it("affiche la sortie ET le transfert de sa direction, jamais ceux des autres", async () => {
    render(<ExitsPage user={demandeur} />);

    expect(await screen.findByText("TRF-2026-004")).toBeTruthy();
    expect(screen.getByText("SOR-2026-001")).toBeTruthy();
    expect(screen.queryByText("TRF-2026-005")).toBeNull();
    expect(screen.getByText("Transfert")).toBeTruthy();
  });

  it("ouvre le détail du transfert depuis l'action de la ligne", async () => {
    render(<ExitsPage user={demandeur} />);
    await screen.findByText("TRF-2026-004");

    const lignes = screen.getAllByRole("row");
    const ligneTransfert = lignes.find((l) =>
      l.textContent?.includes("TRF-2026-004")
    )!;
    fireEvent.click(ligneTransfert.querySelector('button[title="Voir détails"]')!);

    expect(screen.getByTestId("detail-transfert").textContent).toBe("TRF-2026-004");
  });
});
