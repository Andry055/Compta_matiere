// @vitest-environment jsdom
//
// « Journal de comptabilité matière » (StaffDashboard) : le tableau et les
// indicateurs sont construits sur les entrées / sorties lues en base, jamais
// sur un tableau de démonstration.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { EntreeRecord, SortieRecord } from "../lib/movements";

const dashMock = vi.hoisted(() => ({
  entrees: [] as EntreeRecord[],
  sorties: [] as SortieRecord[],
  demandes: [],
  nbFournisseurs: null,
  isLoading: false,
  isRefreshing: false,
  messageErreur: null as string | null,
  refresh: vi.fn(),
}));

vi.mock("../lib/useDashboardLive", () => ({
  useDashboardLive: () => dashMock,
}));

vi.mock("./MaterialEntryModal", () => ({
  MaterialEntryModal: () => null,
}));
vi.mock("./MaterialExitModal", () => ({
  MaterialExitModal: () => null,
}));

import { StaffDashboard, ecrituresJournal } from "./StaffDashboard";

afterEach(cleanup);

const AUJOURDHUI = new Date().toISOString().slice(0, 10);

function entreeValidee(over: Partial<EntreeRecord> = {}): EntreeRecord {
  return {
    id: "e-1",
    reference: "ENT-2026-010",
    dateEntree: AUJOURDHUI,
    materiel: "Ramette A4",
    categorie: "Fourniture",
    quantite: 10,
    fournisseur: "Papeterie Centrale",
    numeroFacture: "FAC-2026-010",
    direction: "DAF - Service Budget",
    service: "Service Budget",
    statut: "Validée",
    responsable: "Rakotomalala Hery",
    documents: [{ nom: "BL-2026-010", type: "Bon de livraison", url: "" }],
    // Date de validation = la plus récente des 3 signatures : aujourd'hui,
    // pour que l'écriture entre dans la période « Aujourd'hui » par défaut.
    signatures: {
      depositaire: AUJOURDHUI,
      chefService1: AUJOURDHUI,
      chefService2: AUJOURDHUI,
    },
    total: 50000,
    lignes: [
      {
        numeroOrdre: 1,
        designation: "Ramette A4",
        espece: "Fourniture",
        unite: "Rame",
        quantite: 10,
        prixUnitaire: 5000,
        montant: 50000,
        nomenclature: "10",
        pieceJustificative: "BL-2026-010",
        observation: "",
      },
    ],
    ...over,
  } as EntreeRecord;
}

function sortieComptabilisee(over: Partial<SortieRecord> = {}): SortieRecord {
  return {
    id: "s-1",
    reference: "SOR-2026-010",
    dateSortie: AUJOURDHUI,
    materiel: "Table pliante",
    categorie: "Mobilier",
    quantite: 2,
    serviceDemandeur: "Service Budget",
    direction: "DAF - Service Budget",
    beneficiaire: "Ravaomanana Nirina",
    responsable: "Rakotomalala Hery",
    statut: "Sortie effectuée",
    justificatif: "BS-2026-010",
    documents: [{ nom: "BS-2026-010", type: "Bon de sortie", url: "" }],
    ...over,
  } as SortieRecord;
}

describe("Journal de comptabilité matière — données de la banque", () => {
  it("affiche les écritures lues sur le backend, sans aucune ligne fictive", () => {
    dashMock.entrees = [entreeValidee()];
    dashMock.sorties = [sortieComptabilisee()];

    render(<StaffDashboard user={{ name: "Ravaomanana Nirina", role: "staff" } as never} />);

    // Écritures réelles : références, désignation et pièce justificative.
    expect(screen.getAllByText("ENT-2026-010").length).toBeGreaterThan(0);
    expect(screen.getAllByText("SOR-2026-010").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Ramette A4").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Table pliante").length).toBeGreaterThan(0);
    expect(screen.getAllByText("BL-2026-010").length).toBeGreaterThan(0);

    // Aucune trace du tableau de démonstration historique.
    expect(screen.queryByText(/HP EliteBook/)).toBeNull();
    expect(screen.queryByText(/2025-001234/)).toBeNull();
  });

  it("ne fabrique aucun mouvement quand la base est vide", () => {
    dashMock.entrees = [];
    dashMock.sorties = [];

    render(<StaffDashboard user={{ name: "Ravaomanana Nirina", role: "staff" } as never} />);

    expect(
      screen.getByText("Aucun mouvement sur la période sélectionnée")
    ).toBeTruthy();
    expect(screen.queryByText(/HP EliteBook/)).toBeNull();
  });
});

describe("ecrituresJournal — projection des écritures", () => {
  it("ajoute les entrées encore en validation avec le statut « pending »", () => {
    const enCours = entreeValidee({
      id: "e-2",
      reference: "ENT-2026-011",
      statut: "En attente",
      signatures: { depositaire: "2026-11-04" },
      dateEntree: "2026-11-04",
    });

    const lignes = ecrituresJournal([entreeValidee(), enCours], []);
    const references = lignes.map((l) => l.batchReference);

    expect(references).toContain("ENT-2026-010");
    expect(references).toContain("ENT-2026-011");
    expect(lignes.find((l) => l.batchReference === "ENT-2026-011")?.status).toBe(
      "pending"
    );
    expect(
      lignes.find((l) => l.batchReference === "ENT-2026-010")?.status
    ).toBe("completed");
  });

  it("trie les écritures de la plus récente à la plus ancienne", () => {
    const ancienne = entreeValidee({
      id: "e-3",
      reference: "ENT-2026-009",
      dateEntree: "2026-09-01",
      signatures: {
        depositaire: "2026-09-01",
        chefService1: "2026-09-02",
        chefService2: "2026-09-03",
      },
      // Total valorisé minimal : la ligne n'a pas d'incidence ici.
      total: 0,
    });

    const lignes = ecrituresJournal([ancienne, entreeValidee()], []);
    expect(lignes[0].date >= lignes[lignes.length - 1].date).toBe(true);
  });
});
