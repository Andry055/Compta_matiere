// @vitest-environment jsdom
//
// Page Transferts d'un DEMANDEUR : un seul tableau, filtrable par sens
// (Tous / Transferts entrants / Transferts sortants) et colonne « Type ».
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { TransfertsPage } from "./TransfertsPage";
import type { User } from "../App";

vi.mock("../lib/api", () => ({
  fetchEntrees: vi.fn(async () => []),
  fetchDirections: vi.fn(async () => []),
  fetchServices: vi.fn(async () => []),
  fetchTransferts: vi.fn(async () => [
    {
      id: "t-in",
      reference: "TRF-2026-101",
      qrToken: "TRF-2026-101",
      date: "2026-11-10",
      direction: "Direction des Ressources Humaines",
      directionDestinataire: "Direction Financière",
      serviceSource: "Service Gestion Personnel",
      serviceDestinataire: "Service Comptabilité",
      materiel: "Imprimante laser",
      materielReference: "IMP-001",
      quantite: 1,
      motif: "",
      observation: "",
      createur: "Randriamampionona Tolotra",
      createurEmail: "",
      responsables: { responsableTransfert: "A", depositaire: "B" },
      validations: {},
      statut: "En attente",
      historique: [],
    },
    {
      id: "t-out",
      reference: "TRF-2026-102",
      qrToken: "TRF-2026-102",
      date: "2026-11-11",
      direction: "Direction Financière",
      directionDestinataire: "Direction du Numérique",
      serviceSource: "Service Comptabilité",
      serviceDestinataire: "Service Informatique",
      materiel: "Scanner réseau",
      materielReference: "SCA-002",
      quantite: 1,
      motif: "",
      observation: "",
      createur: "Randriamampionona Tolotra",
      createurEmail: "",
      responsables: { responsableTransfert: "A", depositaire: "B" },
      validations: {},
      statut: "En attente",
      historique: [],
    },
  ]),
  estTransfertServeur: vi.fn(() => true),
  signerTransfertServeur: vi.fn(async () => ({})),
}));

const demandeur = {
  name: "SOA",
  email: "soa@exemple.mg",
  role: "demandeur",
  department: "Direction Financière",
} as unknown as User;

afterEach(cleanup);
beforeEach(() => localStorage.clear());

describe("Transferts — tableau unique avec filtre de sens (demandeur)", () => {
  it("affiche un seul tableau, la colonne Type et les boutons de filtre", async () => {
    render(<TransfertsPage user={demandeur} />);

    expect(await screen.findByText("Tous (2)")).toBeTruthy();
    expect(screen.getByText("Transferts entrants (1)")).toBeTruthy();
    expect(screen.getByText("Transferts sortants (1)")).toBeTruthy();

    // Un seul tableau : les deux transferts y figurent avec leur type.
    expect(screen.getAllByRole("table")).toHaveLength(1);
    expect(await screen.findByText("TRF-2026-101")).toBeTruthy();
    expect(screen.getByText("TRF-2026-102")).toBeTruthy();
    expect(screen.getAllByText("Arrivée").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Sortie").length).toBeGreaterThan(0);
  });

  it("ouvre directement la fiche du transfert visé par une notification", async () => {
    const oublier = vi.fn();
    render(
      <TransfertsPage
        user={demandeur}
        cible={{ reference: "TRF-2026-102" }}
        onCibleOuverte={oublier}
      />
    );

    expect(await screen.findByText("Informations du transfert")).toBeTruthy();
    expect(screen.getAllByText("TRF-2026-102").length).toBeGreaterThan(0);
    expect(oublier).toHaveBeenCalledTimes(1);
  });

  it("filtre le tableau sur les arrivées puis sur les sorties", async () => {
    render(<TransfertsPage user={demandeur} />);
    await screen.findByText("TRF-2026-101");

    fireEvent.click(screen.getByText("Transferts entrants (1)"));
    expect(screen.getByText("TRF-2026-101")).toBeTruthy();
    expect(screen.queryByText("TRF-2026-102")).toBeNull();

    fireEvent.click(screen.getByText("Transferts sortants (1)"));
    expect(screen.queryByText("TRF-2026-101")).toBeNull();
    expect(screen.getByText("TRF-2026-102")).toBeTruthy();

    fireEvent.click(screen.getByText("Tous (2)"));
    expect(screen.getByText("TRF-2026-101")).toBeTruthy();
    expect(screen.getByText("TRF-2026-102")).toBeTruthy();
  });
});
