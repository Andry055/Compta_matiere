// @vitest-environment jsdom
//
// Tableau de bord du DEMANDEUR : les indicateurs viennent de la base (demandes,
// sorties, arrivées), jamais des tableaux de démonstration.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { User } from "../App";
import type { ActivityItem, EntreeRecord, SortieRecord } from "../lib/movements";
import type { DemandeRecord } from "../lib/demandes";

const dashMock = vi.hoisted(() => ({
  entrees: [] as EntreeRecord[],
  sorties: [] as SortieRecord[],
  demandes: [] as DemandeRecord[],
  nbFournisseurs: null as number | null,
  isLoading: false,
  isRefreshing: false,
  messageErreur: null as string | null,
  refresh: vi.fn(),
}));

vi.mock("../lib/useDashboardLive", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/useDashboardLive")>();
  return {
    ...actual,
    useDashboardLive: () => dashMock,
    // Aucune activité de démonstration : on garde le calcul réel.
    construireActiviteRecente: (
      entrees: EntreeRecord[],
      sorties: SortieRecord[],
      demandes: DemandeRecord[]
    ): ActivityItem[] => actual.construireActiviteRecente(entrees, sorties, demandes),
  };
});

vi.mock("../lib/useMaterialsLive", () => ({
  useMaterialsLive: () => ({
    materials: [
      {
        documentId: "m1",
        designation: "Table",
        quantiteStock: 4,
        statut: "en_stock",
        valeurUnitaire: 200_000,
      },
    ],
    isInitialError: false,
    isRefreshing: false,
    messageErreur: null,
    derniereSync: null,
    refresh: vi.fn(),
  }),
}));

import { Dashboard } from "./Dashboard";

afterEach(cleanup);

const demandeur: User = {
  id: "u1",
  name: "Randriamampionona Tolotra",
  email: "tolotra.randia@mtefop.gov.mg",
  role: "demandeur",
  department: "DRH - Service Gestion Personnel",
  permissions: [],
};

function demande(id: number, statut: DemandeRecord["statut"]): DemandeRecord {
  return {
    id,
    reference: `DEM-2026-00${id}`,
    date: "2026-11-10",
    lignes: [],
    priorite: "Normal",
    statut,
    direction: "Direction des Ressources Humaines",
    service: "Service Gestion Personnel",
    demandeur: "Randriamampionona Tolotra",
  } as DemandeRecord;
}

describe("Tableau de bord du demandeur — données de la base", () => {
  it("compte les demandes, sorties et arrivées reçues du serveur", () => {
    dashMock.demandes = [
      demande(1, "En attente"),
      demande(2, "En attente"),
      demande(3, "Validée"),
    ];
    dashMock.sorties = [
      {
        id: "s1",
        reference: "SOR-2026-001",
        dateSortie: "2026-11-09",
        materiel: "Table",
        categorie: "Mobilier",
        quantite: 2,
        serviceDemandeur: "Service Gestion Personnel",
        direction: "Direction des Ressources Humaines",
        beneficiaire: "Randriamampionona Tolotra",
        responsable: "Dépositaire",
        statut: "Sortie effectuée",
        justificatif: "",
        documents: [],
      } as SortieRecord,
    ];
    dashMock.entrees = [
      {
        id: "e1",
        reference: "ENT-2026-001",
        dateEntree: "2026-11-05",
        materiel: "Ramette",
        categorie: "Fourniture",
        quantite: 3,
        fournisseur: "Fournisseur",
        numeroFacture: "",
        direction: "Direction des Ressources Humaines",
        service: "Service Gestion Personnel",
        statut: "Validée",
        responsable: "Magasinier",
        documents: [],
      } as EntreeRecord,
    ];

    render(<Dashboard user={demandeur} />);

    const valeur = (label: string) =>
      screen.getByText(label).parentElement?.querySelector(".cm-kpi-value")
        ?.textContent;

    expect(valeur("Mes demandes")).toBe("3");
    expect(valeur("Demandes en attente")).toBe("2");
    expect(valeur("Demandes validées")).toBe("1");
    expect(valeur("Matériels reçus")).toBe("2");
    expect(valeur("Entrées récentes")).toBe("1");
  });

  it("n'invente aucun chiffre quand le serveur ne renvoie rien", () => {
    dashMock.demandes = [];
    dashMock.sorties = [];
    dashMock.entrees = [];

    render(<Dashboard user={demandeur} />);

    const valeur = (label: string) =>
      screen.getByText(label).parentElement?.querySelector(".cm-kpi-value")
        ?.textContent;

    expect(valeur("Mes demandes")).toBe("0");
    expect(valeur("Sorties du mois")).toBe("0");
    expect(valeur("Entrées récentes")).toBe("0");
  });
});
