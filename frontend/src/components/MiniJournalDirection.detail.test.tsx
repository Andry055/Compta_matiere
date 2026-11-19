// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MiniJournalDirection } from "./MiniJournalDirection";
import type { User } from "../App";
import type { SortieRecord } from "../lib/movements";
import type { TransfertRecord } from "../lib/transferts";

vi.mock("../lib/api", () => ({
  fetchAllSortiesOrThrow: vi.fn(),
  fetchEntreesDetail: vi.fn(async () => ({ ok: true, entrees: [] })),
  fetchEntreeParId: vi.fn(),
  fetchTransferts: vi.fn(),
  // Référentiel : rapproche « DRH » du nom complet porté par le transfert.
  fetchDirections: vi.fn(async () => [
    {
      documentId: "d_drh",
      nom: "Direction des Ressources Humaines",
      abbreviation: "DRH",
    },
  ]),
  // Remises au détenteur : détenteur/fonction/date lus en base.
  fetchRemisesDetenteurs: vi.fn(async () => []),
}));

vi.mock("./MovementDetailModal", () => ({
  MovementDetailModal: ({ open, sortie }: any) =>
    open && sortie ? (
      <div data-testid="detail-sortie">{sortie.reference}</div>
    ) : null,
}));

vi.mock("./TransfertDetailModal", () => ({
  TransfertDetailModal: ({ open, transfert }: any) =>
    open && transfert ? (
      <div data-testid="detail-transfert">{transfert.reference}</div>
    ) : null,
}));

import {
  fetchAllSortiesOrThrow,
  fetchTransferts,
  fetchEntreesDetail,
} from "../lib/api";

afterEach(cleanup);

/** Les onglets Radix s'activent au pointer down (pas au seul `click`). */
function ouvrirOnglet(nom: RegExp) {
  const declencheur = screen.getByRole("tab", { name: nom });
  fireEvent.mouseDown(declencheur, { button: 0 });
  fireEvent.click(declencheur);
}

const direction = "Direction des Ressources Humaines";

const user: User = {
  id: "u1",
  name: "Randriamampionona Tolotra",
  email: "tolotra.randria@mtefop.gov.mg",
  role: "demandeur",
  department: "DRH - Service Gestion Personnel",
  permissions: [],
};

const sortieRemise: SortieRecord = {
  id: "sortie-1",
  reference: "SOR-2026-006",
  dateSortie: "2026-11-06",
  dateRemise: "2026-11-06",
  materiel: "Table",
  categorie: "Mobilier",
  quantite: 1,
  serviceDemandeur: "Service Gestion Personnel",
  direction,
  beneficiaire: "Randriamampionona Tolotra",
  responsable: "Randriamampionona Tolotra",
  statut: "Sortie effectuée",
  justificatif: "",
  documents: [],
};

const transfertValide: TransfertRecord = {
  id: "trf-1",
  reference: "TRF-2026-004",
  qrToken: "TRF-2026-004",
  date: "2026-11-10",
  direction,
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
  responsables: { responsableTransfert: "Randriamampionona Tolotra", depositaire: "" },
  validations: {
    responsableTransfert: { date: "2026-11-10T08:00:00.000Z", signataire: "A" },
    depositaire: { date: "2026-11-10T09:00:00.000Z", signataire: "B" },
    logistique: { date: "2026-11-10T10:00:00.000Z", signataire: "C" },
  },
  statut: "En attente",
  historique: [],
};

beforeEach(() => {
  vi.mocked(fetchAllSortiesOrThrow).mockResolvedValue([sortieRemise]);
  vi.mocked(fetchTransferts).mockResolvedValue([transfertValide]);
  vi.mocked(fetchEntreesDetail).mockResolvedValue({ ok: true, entrees: [] });
});

describe("Mini-journal : lignes Sorties reliées à leur détail", () => {
  it("ouvre le détail de l'ordre de sortie depuis la ligne (rôle habilité)", async () => {
    // Le Demandeur ne voit plus les sorties de stock : la liste des sorties
    // reste celle des rôles habilités (dépositaire, magasinier, logistique…).
    render(
      <MiniJournalDirection
        user={{ ...user, role: "magasinier", department: "DAF - Service Comptabilité Matière" }}
      />
    );
    await screen.findByRole("tab", { name: /Sorties/ });
    ouvrirOnglet(/Sorties/);

    const ligne = (await screen.findByText("SOR-2026-006")).closest("tr")!;
    fireEvent.click(ligne.querySelector('button[title="Voir détails"]')!);

    expect(screen.getByTestId("detail-sortie").textContent).toBe("SOR-2026-006");
  });

  it("ouvre le détail du transfert pour une ligne issue d'un transfert", async () => {
    render(<MiniJournalDirection user={user} />);
    await screen.findByRole("tab", { name: /Sortants/ });
    ouvrirOnglet(/Sortants/);

    const ligne = (await screen.findByText("TRF-2026-004")).closest("tr")!;
    fireEvent.click(ligne.querySelector('button[title="Voir détails"]')!);

    expect(screen.getByTestId("detail-transfert").textContent).toBe("TRF-2026-004");
    expect(screen.queryByTestId("detail-sortie")).toBeNull();
  });
});
