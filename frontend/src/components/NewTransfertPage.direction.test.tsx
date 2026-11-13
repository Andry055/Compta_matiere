// @vitest-environment jsdom
//
// L'origine du transfert n'est PLUS à saisir :
//   - la Direction et le service d'origine sont DÉDUITS DU COMPTE connecté
//     (département « Direction - Service » du profil) et affichés en lecture
//     seule dans le bloc « ORIGINE — ISSUE DE VOTRE COMPTE » ;
//   - l'assistant ne compte plus que 3 étapes, la première étant la
//     « Direction destinataire » (jamais la Direction du compte) ;
//   - le motif est une donnée SAISIE (champ libre) et le circuit de
//     validation compte 3 signatures : Responsable du transfert, Dépositaire,
//     Logistique (plus de chefs de service).
//
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NewTransfertPage } from "./NewTransfertPage";
import {
  fetchAllSortiesOrThrow,
  fetchDirections,
  fetchMaterials,
  fetchServices,
} from "../lib/api";
import type { MaterialOption, RefOption } from "../lib/api";
import type { EntreeRecord } from "../lib/movements";
import type { User } from "../App";

vi.mock("../lib/api", () => ({
  fetchDirections: vi.fn(async () => [] as RefOption[]),
  fetchServices: vi.fn(async () => [] as RefOption[]),
  // Étape 2 « Matériel » : aucune fiche Équipement dans ce test.
  fetchMaterials: vi.fn(async () => []),
  // Aucun transfert en base dans ce test : le stock vient du localStorage.
  fetchTransferts: vi.fn(async () => []),
  // Arrivées « demande validée » : aucune dans ces tests.
  fetchAllSortiesOrThrow: vi.fn(async () => []),
  creerTransfertServeur: vi.fn(async () => ({})),
}));

afterEach(cleanup);
beforeEach(() => {
  localStorage.clear();
  vi.mocked(fetchDirections).mockReset();
  vi.mocked(fetchServices).mockReset();
  vi.mocked(fetchServices).mockResolvedValue([]);
  vi.mocked(fetchMaterials).mockReset();
  vi.mocked(fetchMaterials).mockResolvedValue([]);
});

function compte(departement: string): User {
  return {
    id: "u1",
    name: "Randriamampionona Tolotra",
    email: "tolotra.randria@mtefop.gov.mg",
    role: "demandeur",
    department: departement,
    permissions: [],
  };
}

function renderFormulaire(departement: string, entrees: EntreeRecord[] = []) {
  return render(
    <NewTransfertPage
      user={compte(departement)}
      entrees={entrees}
      onClose={() => {}}
      onCreated={() => {}}
    />
  );
}

describe("Nouveau transfert — origine issue du compte et formulaire", () => {
  it("affiche en lecture seule la Direction et le Service du compte", async () => {
    vi.mocked(fetchDirections).mockResolvedValue([
      {
        documentId: "dir-daf",
        nom: "Direction des Affaires Financières",
        abbreviation: "DAF",
      },
    ]);
    vi.mocked(fetchServices).mockResolvedValue([
      {
        documentId: "svc-compta",
        nom: "Service Comptabilité Matière",
        directionId: "dir-daf",
      },
    ]);

    renderFormulaire("DAF - Service Comptabilité Matière");

    await waitFor(() =>
      expect(
        screen.getAllByText("Direction des Affaires Financières")
      ).not.toHaveLength(0)
    );
    expect(
      screen.getAllByText("Service Comptabilité Matière")
    ).not.toHaveLength(0);
    // Les deux valeurs vivent dans le bloc d'origine, pas dans un sélecteur.
    expect(screen.getByText("ORIGINE — ISSUE DE VOTRE COMPTE")).toBeTruthy();
  });

  it("ne propose jamais la Direction du compte comme Direction destinataire", async () => {
    vi.mocked(fetchDirections).mockResolvedValue([
      {
        documentId: "dir-daf",
        nom: "Direction des Affaires Financières",
        abbreviation: "DAF",
      },
      { documentId: "dir-drh", nom: "Direction DRH", abbreviation: "DRH" },
    ]);

    renderFormulaire("DAF - Service Comptabilité Matière");
    await waitFor(() =>
      expect(
        screen.getAllByText("Direction des Affaires Financières")
      ).not.toHaveLength(0)
    );

    // La 1ʳᵉ liste est la Direction destinataire.
    const destination = screen.getAllByRole("combobox")[0] as HTMLSelectElement;
    const valeurs = Array.from(destination.options).map((o) => o.value);
    expect(valeurs).not.toContain("Direction des Affaires Financières");
    expect(valeurs).toContain("Direction DRH");
  });

  it("propose le motif comme champ libre (donnée saisie, pas de liste)", async () => {
    renderFormulaire("DRH - Service Gestion Personnel");

    const champMotif = await screen.findByPlaceholderText("Motif du transfert…");
    expect(champMotif.tagName).toBe("INPUT");
    expect(
      screen.queryByRole("option", { name: "Rétransfert interne" })
    ).toBeNull();
  });

  it("n'affiche que 3 validations : Responsable du transfert, Dépositaire, Logistique", async () => {
    renderFormulaire("DRH - Service Gestion Personnel");

    expect(await screen.findByText("1. Responsable du transfert")).toBeTruthy();
    expect(screen.getByText("2. Dépositaire")).toBeTruthy();
    expect(screen.getByText("3. Logistique")).toBeTruthy();
    expect(screen.getByText("0 / 3")).toBeTruthy();
    expect(screen.queryByText(/Chef de service/)).toBeNull();
  });

  it("propose le Chef logistique comme 3ᵉ responsable (prérempli)", async () => {
    renderFormulaire("DRH - Service Gestion Personnel");

    const champ = (await screen.findByPlaceholderText(
      "Chef logistique…"
    )) as HTMLInputElement;
    expect(champ.value).toBe("Razafindrakoto Tojo");
    // Le bloc reste éditable, comme les deux autres responsables.
    fireEvent.change(champ, { target: { value: "Rakoto Jean" } });
    expect(champ.value).toBe("Rakoto Jean");
  });

  it("propose le matériel ARRIVÉ (réceptions) de la direction, pas les fiches Équipement", async () => {
    vi.mocked(fetchDirections).mockResolvedValue([
      {
        documentId: "dir-drh",
        nom: "Direction des Ressources Humaines",
        abbreviation: "DRH",
      },
    ]);
    vi.mocked(fetchServices).mockResolvedValue([
      {
        documentId: "svc-gest",
        nom: "Service Gestion Personnel",
        directionId: "dir-drh",
      },
    ]);
    // Une fiche Équipement existe, mais elle ne doit PLUS alimenter la liste.
    vi.mocked(fetchMaterials).mockResolvedValue([
      {
        documentId: "mat-1",
        designation: "Ordinateurs portables HP",
        nomenclature: "INFO-001",
        quantiteStock: 5,
        statut: "en_stock",
      } as MaterialOption,
    ]);

    const arrivee: EntreeRecord = {
      id: "entree-1",
      reference: "ENT-2026-001",
      dateEntree: "2026-11-05",
      materiel: "Ramette de papier A4",
      categorie: "Fourniture",
      quantite: 3,
      fournisseur: "Fournisseur",
      numeroFacture: "",
      direction: "Direction des Ressources Humaines",
      service: "Service Gestion Personnel",
      statut: "Validée",
      responsable: "Responsable",
      documents: [],
    };

    renderFormulaire("DRH - Service Gestion Personnel", [arrivee]);

    // Étape 2 — Matériel
    fireEvent.click(await screen.findByRole("button", { name: /Matériel/ }));

    expect(
      await screen.findByRole("option", {
        name: /Ramette de papier A4 — disponible : 3/,
      })
    ).toBeTruthy();
    // La liste vient des arrivées, jamais du référentiel Équipements.
    expect(
      screen.queryByRole("option", { name: /Ordinateurs portables HP/ })
    ).toBeNull();
    expect(fetchMaterials).not.toHaveBeenCalled();
  });

  it("propose aussi le matériel des demandes validées (arrivées du mini-journal)", async () => {
    vi.mocked(fetchDirections).mockResolvedValue([
      {
        documentId: "dir-drh",
        nom: "Direction des Ressources Humaines",
        abbreviation: "DRH",
      },
    ]);
    vi.mocked(fetchServices).mockResolvedValue([
      {
        documentId: "svc-gest",
        nom: "Service Gestion Personnel",
        directionId: "dir-drh",
      },
    ]);

    // Demande validée de la direction (matériel remis) : elle apparaît dans
    // Réceptions et dans le mini-journal, donc elle est transférable.
    const sortieValidee = {
      id: "sortie-1",
      reference: "SOR-2026-010",
      demandeReference: "DEM-2026-010",
      dateSortie: "2026-11-09",
      materiel: "Ordinateur portable",
      categorie: "Informatique",
      quantite: 4,
      serviceDemandeur: "Service Gestion Personnel",
      direction: "Direction des Ressources Humaines",
      beneficiaire: "Agent",
      demandeur: "Agent",
      responsable: "Dépositaire",
      statut: "Sortie effectuée" as const,
      justificatif: "Demande",
      documents: [],
      lignes: [
        {
          documentId: "ligne-1",
          designation: "Ordinateur portable",
          quantite: 4,
          valeurUnitaire: 1_000_000,
          montant: 4_000_000,
        },
      ],
    };
    vi.mocked(fetchAllSortiesOrThrow).mockResolvedValue([sortieValidee as never]);

    renderFormulaire("DRH - Service Gestion Personnel");

    fireEvent.click(await screen.findByRole("button", { name: /Matériel/ }));

    expect(
      await screen.findByRole("option", {
        name: /Ordinateur portable — disponible : 4/,
      })
    ).toBeTruthy();
  });

  it("affiche la Direction brute du département quand aucune ne correspond", async () => {
    vi.mocked(fetchDirections).mockResolvedValue([
      {
        documentId: "dir-drh",
        nom: "Direction des Ressources Humaines",
        abbreviation: "DRH",
      },
    ]);

    renderFormulaire("DIRECTION INCONNUE - Service X");

    await waitFor(() =>
      expect(screen.getAllByText("DIRECTION INCONNUE")).not.toHaveLength(0)
    );
  });
});
