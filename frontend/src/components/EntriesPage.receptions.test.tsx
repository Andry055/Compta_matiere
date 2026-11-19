// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { EntriesPage } from "./EntriesPage";
import type { EntreeRecord } from "../lib/movements";
import type { User } from "../App";

const {
  fetchEntreesDetailMock,
  fetchEntreeParIdMock,
  transfertsMock,
  fetchTransfertsMock,
  fetchDirectionsMock,
  fetchSortiesMock,
} = vi.hoisted(() => ({
  fetchEntreesDetailMock: vi.fn(),
  fetchEntreeParIdMock: vi.fn(),
  transfertsMock: vi.fn(() => []),
  fetchTransfertsMock: vi.fn(async () => []),
  fetchDirectionsMock: vi.fn(async () => [
    { nom: "Direction des Ressources Humaines", abbreviation: "DRH" },
  ]),
  fetchSortiesMock: vi.fn(async () => []),
}));

vi.mock("../lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/api")>();
  return {
    ...actual,
    fetchEntreesDetail: fetchEntreesDetailMock,
    fetchEntreeParId: fetchEntreeParIdMock,
    fetchTransferts: fetchTransfertsMock,
    fetchDirections: fetchDirectionsMock,
    fetchAllSortiesOrThrow: fetchSortiesMock,
  };
});

vi.mock("../lib/transfers", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/transfers")>();
  return { ...actual, getEntreesTransfert: transfertsMock };
});

vi.mock("./NewEntryPage", () => ({
  NewEntryPage: () => <div data-testid="new-entry-page" />,
}));
vi.mock("./MovementDetailModal", () => ({ MovementDetailModal: () => null }));

afterEach(cleanup);
beforeEach(() => {
  fetchEntreesDetailMock.mockReset();
  fetchEntreeParIdMock.mockReset();
  transfertsMock.mockReset();
  transfertsMock.mockReturnValue([]);
  fetchTransfertsMock.mockReset();
  fetchTransfertsMock.mockResolvedValue([]);
  fetchDirectionsMock.mockReset();
  fetchDirectionsMock.mockResolvedValue([
    { nom: "Direction des Ressources Humaines", abbreviation: "DRH" },
  ]);
  fetchSortiesMock.mockReset();
  fetchSortiesMock.mockResolvedValue([]);
});

const admin: User = {
  id: "admin-1",
  name: "Marie RAKOTO",
  email: "admin@example.mg",
  role: "admin",
  department: "Administration Centrale",
  permissions: [],
};

const magasinier: User = {
  id: "magasinier-1",
  name: "Test Magasinier",
  email: "magasinier@example.mg",
  role: "magasinier",
  department: "DAF - Magasin & Entrepôt",
  permissions: [],
};

const demandeur: User = {
  id: "demandeur-1",
  name: "Test Demandeur",
  email: "demandeur@example.mg",
  role: "demandeur",
  department: "DRH - Personnel",
  permissions: [],
};

const entreeEnBase: EntreeRecord = {
  id: "entree-2026-001",
  reference: "ENT-2026-001",
  dateEntree: "2026-11-09",
  materiel: "Ordinateur portable",
  categorie: "Informatique",
  quantite: 2,
  fournisseur: "Fournisseur Test",
  numeroFacture: "FAC-001",
  direction: "Direction des Ressources Humaines",
  service: "Service du Personnel",
  statut: "En attente",
  responsable: "Responsable Test",
  documents: [],
};

describe("Réceptions — signatures", () => {
  it("affiche le détail des signatures relu dans la base", async () => {
    fetchEntreesDetailMock.mockResolvedValue({
      ok: true,
      entrees: [
        {
          ...entreeEnBase,
          signatures: { depositaire: "2026-11-09T08:00:00.000Z" },
          signataires: { depositaire: "Rakotomalala Hery" },
        },
      ],
    });
    fetchEntreeParIdMock.mockResolvedValue({
      ...entreeEnBase,
      signatures: { depositaire: "2026-11-09T08:00:00.000Z" },
      signataires: { depositaire: "Rakotomalala Hery" },
    });

    render(<EntriesPage user={{ ...demandeur, role: "admin" }} />);

    fireEvent.click(
      await screen.findByRole("button", {
        name: /Voir les signatures de l'entrée ENT-2026-001/,
      })
    );

    await waitFor(() =>
      expect(fetchEntreeParIdMock).toHaveBeenCalledWith("entree-2026-001")
    );
    const modale = await screen.findByRole("dialog");
    expect(within(modale).getByText("1/3 signatures")).toBeTruthy();
    expect(within(modale).getAllByText("Rakotomalala Hery").length).toBe(1);
    expect(within(modale).getAllByText("En attente").length).toBe(2);
  });
});

describe("Réceptions — données Strapi", () => {
  it("affiche les entrées de la base même si la direction est renvoyée avec son nom complet", async () => {
    fetchEntreesDetailMock.mockResolvedValue({
      ok: true,
      entrees: [entreeEnBase],
    });
    transfertsMock.mockReturnValue([
      { ...entreeEnBase, id: "local-transfer", reference: "TRF-LOCAL" },
    ]);

    render(<EntriesPage user={demandeur} />);

    expect(await screen.findByText("ENT-2026-001")).toBeTruthy();
    expect(screen.queryByText("TRF-LOCAL")).toBeNull();
    expect(screen.getByText("Source : base Arrivée matériel (Strapi)")).toBeTruthy();
    expect(screen.getByText("Tableau des entrées (1)")).toBeTruthy();
  });

  it("ajoute les arrivées par transfert validé destiné à la direction", async () => {
    fetchEntreesDetailMock.mockResolvedValue({ ok: true, entrees: [] });
    fetchTransfertsMock.mockResolvedValue([
      {
        id: "trf-1",
        reference: "TRF-2026-001",
        date: "2026-11-10",
        direction: "Direction Financière",
        directionDestinataire: "Direction des Ressources Humaines",
        serviceSource: "Service Budget",
        serviceDestinataire: "",
        materiel: "Onduleur 650VA",
        materielReference: "12",
        quantite: 3,
        motif: "Transfert",
        observation: "",
        createur: "Createur Test",
        createurEmail: "createur@example.mg",
        responsables: {
          responsableTransfert: "R",
          depositaire: "D",
          logistique: "L",
        },
        validations: {
          responsableTransfert: { date: "2026-11-10", signataire: "R" },
          depositaire: { date: "2026-11-11", signataire: "D" },
          logistique: { date: "2026-11-12", signataire: "L" },
        },
        statut: "Validée",
        historique: [],
      },
    ]);

    render(<EntriesPage user={demandeur} />);

    expect(await screen.findByText("TRF-2026-001")).toBeTruthy();
    expect(screen.getByText("Transfert entrant")).toBeTruthy();
    expect(screen.getByText("Tableau des entrées (1)")).toBeTruthy();
  });

  it("ajoute les arrivées par demande validée de la direction", async () => {
    fetchEntreesDetailMock.mockResolvedValue({ ok: true, entrees: [] });
    fetchSortiesMock.mockResolvedValue([
      {
        id: "sortie-1",
        reference: "SOR-2026-004",
        demandeReference: "DEM-2026-009",
        dateSortie: "2026-11-08",
        dateSignatureLogistique: "2026-11-09",
        materiel: "Ramette A4",
        categorie: "Fourniture",
        quantite: 5,
        direction: "Direction des Ressources Humaines",
        serviceDemandeur: "Service du Personnel",
        demandeur: "Demandeur Test",
        beneficiaire: "Demandeur Test",
        statut: "Sortie effectuée",
        magasinier_signed: true,
        depositaire_signed: true,
        logistique_signed: true,
        lignes: [],
        documents: [],
      },
    ]);

    render(<EntriesPage user={demandeur} />);

    expect(await screen.findByText("DEM-2026-009")).toBeTruthy();
    expect(screen.getByText("Demande validée — à réceptionner")).toBeTruthy();
  });

  it("garde une réponse base vide comme vide et ne présente pas les données locales comme serveur", async () => {
    fetchEntreesDetailMock.mockResolvedValue({ ok: true, entrees: [] });

    render(<EntriesPage user={demandeur} />);

    expect(await screen.findByText("Source : base Arrivée matériel (Strapi)")).toBeTruthy();
    expect(screen.getByText("Aucune entrée disponible")).toBeTruthy();
  });

  it("affiche une erreur et permet de réessayer lorsque le serveur refuse la lecture", async () => {
    fetchEntreesDetailMock.mockResolvedValue({
      ok: false,
      echec: "acces_refuse",
    });

    render(<EntriesPage user={demandeur} />);

    expect(await screen.findByText("Votre compte n'est pas autorisé à consulter ces réceptions.")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Réessayer" })).toBeTruthy();
  });

  it("admin : le bouton Nouvelle entrée est masqué (consultation seule)", async () => {
    fetchEntreesDetailMock.mockResolvedValue({ ok: true, entrees: [] });

    render(<EntriesPage user={admin} />);

    await screen.findByText("Suivi des entrées de matériels");
    expect(
      screen.queryByRole("button", { name: /Nouvelle entrée/i })
    ).toBeNull();
  });

  it("un rôle habilité ouvre le formulaire sans casser l'ordre des hooks", async () => {
    fetchEntreesDetailMock.mockResolvedValue({ ok: true, entrees: [] });

    render(<EntriesPage user={magasinier} />);

    const bouton = await screen.findByRole("button", {
      name: /Nouvelle entrée/i,
    });
    fireEvent.click(bouton);

    expect(await screen.findByTestId("new-entry-page")).toBeTruthy();
  });
});
