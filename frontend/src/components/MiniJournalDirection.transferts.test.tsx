// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MiniJournalDirection } from "./MiniJournalDirection";
import type { TransfertRecord } from "../lib/transferts";
import type { User } from "../App";
import type { EntreeRecord, SortieRecord } from "../lib/movements";

vi.mock("../lib/api", () => ({
  fetchAllSortiesOrThrow: vi.fn(async () => []),
  fetchEntreesDetail: vi.fn(async () => ({ ok: true, entrees: [] })),
  fetchEntreeParId: vi.fn(),
  fetchTransferts: vi.fn(),
  // Référentiel des directions : permet le rapprochement abréviation ↔ nom.
  fetchDirections: vi.fn(async () => []),
  // Remises au détenteur : détenteur/fonction/date lus en base.
  fetchRemisesDetenteurs: vi.fn(async () => []),
}));

import {
  fetchAllSortiesOrThrow,
  fetchEntreesDetail,
  fetchTransferts,
  fetchDirections,
} from "../lib/api";

afterEach(cleanup);

const direction = "Direction Financière";

function transfert(
  reference: string,
  signed: Array<"responsableTransfert" | "depositaire" | "logistique">,
  directionDestinataire: string = direction
): TransfertRecord {
  const validations: TransfertRecord["validations"] = {};
  signed.forEach((key) => {
    validations[key] = {
      date: "2026-11-11T12:00:00.000Z",
      signataire: "Validateur",
    };
  });

  return {
    id: reference,
    reference,
    qrToken: reference,
    date: "2026-11-11",
    direction: "Direction des Ressources Humaines",
    directionDestinataire,
    serviceSource: "Service Gestion Personnel",
    serviceDestinataire: "",
    materiel: `Matériel ${reference}`,
    materielReference: "MAT-001",
    quantite: 1,
    motif: "Transfert",
    observation: "",
    createur: "Demandeur",
    createurEmail: "demandeur@example.test",
    responsables: {
      responsableTransfert: "Demandeur",
      depositaire: "Dépositaire",
    },
    validations,
    statut: "En attente",
    historique: [],
  };
}

describe("Mini-journal de la direction destinataire", () => {
  it("n'inscrit un transfert aux arrivées qu'après les trois validations", async () => {
    vi.mocked(fetchTransferts).mockResolvedValue([
      transfert("TRF-2026-001", ["responsableTransfert", "depositaire"]),
      transfert("TRF-2026-002", [
        "responsableTransfert",
        "depositaire",
        "logistique",
      ]),
    ]);

    const user: User = {
      id: "direction-user",
      name: "Agent",
      email: "agent@example.test",
      role: "demandeur",
      department: direction,
      permissions: [],
    };
    render(<MiniJournalDirection user={user} />);

    expect(await screen.findByText("Entrants (1)")).toBeTruthy();
    expect(screen.getByText("TRF-2026-002")).toBeTruthy();
    expect(screen.queryByText("TRF-2026-001")).toBeNull();
  });

  it("présente un transfert validé partant de la direction dans l'onglet Sortants", async () => {
    vi.mocked(fetchTransferts).mockResolvedValue([
      transfert(
        "TRF-2026-020",
        ["responsableTransfert", "depositaire", "logistique"],
        "Direction Financière"
      ),
    ]);

    const user: User = {
      id: "direction-user",
      name: "Agent",
      email: "agent@example.test",
      role: "demandeur",
      department: "Direction des Ressources Humaines",
      permissions: [],
    };
    render(<MiniJournalDirection user={user} />);

    expect(await screen.findByText("Sortants (1)")).toBeTruthy();
    // Les onglets Radix s'activent au pointer down (pas au seul `click`).
    const ongletSorties = screen.getByRole("tab", { name: /Sortants/ });
    fireEvent.mouseDown(ongletSorties, { button: 0 });
    fireEvent.click(ongletSorties);
    // Le matériel affiché est UNIQUEMENT celui du transfert (pas tout le
    // matériel de la direction), avec la direction d'origine et la destination.
    expect(screen.getByText("TRF-2026-020")).toBeTruthy();
    const ligne = screen.getByText("TRF-2026-020").closest("tr");
    expect(ligne?.textContent).toContain("Matériel TRF-2026-020");
    expect(ligne?.textContent).toContain("Direction des Ressources Humaines");
    expect(ligne?.textContent).toContain("Direction Financière");
    expect(ligne?.textContent).toContain("Validée");
  });

  it("n'affiche ni les sorties de stock ni les transferts non validés dans l'onglet Sortants", async () => {
    vi.mocked(fetchDirections).mockResolvedValue([]);
    vi.mocked(fetchEntreesDetail).mockResolvedValue({ ok: true, entrees: [] });
    vi.mocked(fetchTransferts).mockResolvedValue([
      transfert("TRF-2026-030", ["responsableTransfert", "depositaire"]),
    ]);
    vi.mocked(fetchAllSortiesOrThrow).mockResolvedValue([
      {
        id: "sortie-remise",
        reference: "SOR-2026-001",
        dateSortie: "2026-11-09",
        dateRemise: "2026-11-10",
        materiel: "Chaise remise",
        categorie: "Mobilier",
        quantite: 1,
        serviceDemandeur: "Service Gestion Personnel",
        direction: "Direction des Ressources Humaines",
        beneficiaire: "Agent",
        responsable: "Dépositaire",
        statut: "Sortie effectuée",
        justificatif: "",
        documents: [],
      } satisfies SortieRecord,
    ]);

    const user: User = {
      id: "direction-user",
      name: "Agent",
      email: "agent@example.test",
      role: "demandeur",
      department: "Direction des Ressources Humaines",
      permissions: [],
    };
    render(<MiniJournalDirection user={user} />);

    expect(await screen.findByText("Sortants (0)")).toBeTruthy();
    const ongletSorties = screen.getByRole("tab", { name: /Sortants/ });
    fireEvent.mouseDown(ongletSorties, { button: 0 });
    fireEvent.click(ongletSorties);
    expect(
      screen.getByText("Aucun transfert validé ne part de votre direction.")
    ).toBeTruthy();
    expect(screen.queryByText("SOR-2026-001")).toBeNull();
    expect(screen.queryByText("TRF-2026-030")).toBeNull();
  });

  it("rapproche l'abréviation du département du nom complet de la direction du transfert", async () => {
    vi.mocked(fetchDirections).mockResolvedValue([
      {
        documentId: "d_drh",
        nom: "Direction des Ressources Humaines",
        abbreviation: "DRH",
      },
    ]);
    // Transfert ENTRANT (origine : une autre direction) : le test porte sur le
    // rapprochement « DRH » ↔ « Direction des Ressources Humaines ».
    vi.mocked(fetchTransferts).mockResolvedValue([
      {
        ...transfert(
          "TRF-2026-010",
          ["responsableTransfert", "depositaire", "logistique"],
          "Direction des Ressources Humaines"
        ),
        direction: "Direction Financière",
        serviceSource: "Service Comptabilité Matière",
      },
    ]);

    const user: User = {
      id: "direction-user",
      name: "Agent",
      email: "agent@example.test",
      role: "demandeur",
      department: "DRH - Service Gestion Personnel",
      permissions: [],
    };
    render(<MiniJournalDirection user={user} />);

    // Le transfert porte « Direction des Ressources Humaines », le compte « DRH ».
    expect(await screen.findByText("TRF-2026-010")).toBeTruthy();
  });

  it("affiche chaque matériel d'une entrée avec sa quantité dans la page demandeur", async () => {
    const entree: EntreeRecord = {
      id: "entree-1",
      reference: "ENT-2026-001",
      dateEntree: "2026-11-10",
      materiel: "Ordinateur, Imprimante",
      categorie: "Informatique",
      quantite: 4,
      fournisseur: "Fournisseur",
      numeroFacture: "",
      direction,
      service: "Service Informatique",
      statut: "Validée",
      responsable: "Responsable",
      documents: [],
      total: 1_250_000,
      lignes: [
        {
          numeroOrdre: 1,
          documentId: "ligne-1",
          designation: "Ordinateur",
          espece: "Informatique",
          unite: "unité",
          quantite: 1,
          prixUnitaire: 1_000_000,
          montant: 1_000_000,
          nomenclature: "",
          pieceJustificative: "",
          observation: "",
        },
        {
          numeroOrdre: 2,
          documentId: "ligne-2",
          designation: "Imprimante",
          espece: "Informatique",
          unite: "pièce",
          quantite: 3,
          prixUnitaire: 83_333,
          montant: 250_000,
          nomenclature: "",
          pieceJustificative: "",
          observation: "",
        },
      ],
    };
    vi.mocked(fetchEntreesDetail).mockResolvedValue({
      ok: true,
      entrees: [entree],
    });

    const user: User = {
      id: "direction-user",
      name: "Agent",
      email: "agent@example.test",
      role: "demandeur",
      department: direction,
      permissions: [],
    };
    render(<MiniJournalDirection user={user} />);

    expect(await screen.findByText("ENT-2026-001")).toBeTruthy();
    expect(screen.getByText("Ordinateur")).toBeTruthy();
    expect(screen.getByText("Imprimante")).toBeTruthy();
    expect(screen.getByText("1 unité")).toBeTruthy();
    expect(screen.getByText("3 pièce")).toBeTruthy();
  });

  it("affiche les demandes validées à 3/3 comme arrivées à réceptionner dans la bonne direction", async () => {
    const sortieRemise: SortieRecord = {
      id: "sortie-remise",
      reference: "SOR-2026-001",
      demandeReference: "DEM-2026-001",
      dateSortie: "2026-11-09",
      dateRemise: "2026-11-10",
      materiel: "Ordinateur remis",
      categorie: "Informatique",
      quantite: 2,
      serviceDemandeur: "Service Informatique",
      direction,
      beneficiaire: "Agent",
      demandeur: "Agent",
      responsable: "Dépositaire",
      statut: "Sortie effectuée",
      magasinier_signed: true,
      depositaire_signed: true,
      logistique_signed: true,
      justificatif: "Demande",
      documents: [],
      lignes: [
        {
          documentId: "sortie-ligne-1",
          designation: "Ordinateur remis",
          quantite: 2,
          valeurUnitaire: 400_000,
          montant: 800_000,
        },
      ],
    };
    const demandePasEncoreRemise = {
      ...sortieRemise,
      id: "sortie-attente",
      reference: "SOR-2026-002",
      demandeReference: "DEM-2026-002",
      materiel: "Ordinateur en attente",
      statut: "Validée" as const,
      dateRemise: undefined,
      magasinier_signed: true,
      depositaire_signed: true,
      logistique_signed: true,
    };
    const demandeDeuxSignatures = {
      ...demandePasEncoreRemise,
      id: "sortie-deux-signatures",
      demandeReference: "DEM-2026-004",
      materiel: "Ordinateur sans validation finale",
      logistique_signed: false,
    };
    const autreDirection = {
      ...sortieRemise,
      id: "sortie-autre-direction",
      demandeReference: "DEM-2026-003",
      direction: "Direction Informatique",
      materiel: "Ordinateur autre direction",
    };
    vi.mocked(fetchAllSortiesOrThrow).mockResolvedValue([
      sortieRemise,
      demandePasEncoreRemise,
      demandeDeuxSignatures,
      autreDirection,
    ]);

    const user: User = {
      id: "direction-user",
      name: "Agent",
      email: "agent@example.test",
      role: "demandeur",
      department: direction,
      permissions: [],
    };
    render(<MiniJournalDirection user={user} />);

    expect(await screen.findByText("DEM-2026-001")).toBeTruthy();
    expect(screen.getAllByText("Ordinateur remis").length).toBeGreaterThan(0);
    expect(screen.getAllByText("2 unité").length).toBeGreaterThan(0);
    expect(screen.getByText("DEM-2026-001").closest("tr")?.textContent).toContain(
      "2026-11-09"
    );
    expect(screen.getByText("DEM-2026-002").closest("tr")?.textContent).toContain(
      "Demande validée — à réceptionner"
    );
    // Règle demandée : une DEMANDE VALIDÉE fait apparaître le matériel dans
    // les arrivées de sa direction, même si un drapeau de signature n'a pas
    // encore été relevé sur l'ordre de sortie.
    expect(screen.getByText("DEM-2026-004")).toBeTruthy();
    // En revanche, aucune arrivée d'une AUTRE direction n'est affichée.
    expect(screen.queryByText("DEM-2026-003")).toBeNull();
  });
});
