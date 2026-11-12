// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { MyRequests } from "./MyRequests";
import type { DemandeRecord } from "../lib/demandes";
import type { User } from "../App";

const { fetchDemandesDetailMock } = vi.hoisted(() => ({
  fetchDemandesDetailMock: vi.fn(),
}));

vi.mock("../lib/demandes", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../lib/demandes")>();
  return { ...actual, fetchDemandesDetail: fetchDemandesDetailMock };
});

vi.mock("../lib/useMaterialsLive", () => ({
  useMaterialsLive: () => ({
    materials: [],
    isLoading: false,
    isInitialError: false,
    isRefreshing: false,
    messageErreur: null,
    derniereSync: null,
    changementsQuantite: [],
    refresh: vi.fn(),
  }),
}));

afterEach(cleanup);
beforeEach(() => {
  localStorage.clear();
  fetchDemandesDetailMock.mockReset();
});

const demande: DemandeRecord = {
  id: 21,
  documentId: "demande-doc-21",
  reference: "DEM-2026-021",
  date: "2026-10-18",
  lignes: [
    {
      categorie: "Informatique",
      materiel: "Ordinateur portable",
      quantite: 1,
      motif: "Équipement de travail",
    },
  ],
  priorite: "Normal",
  statut: "Validée",
  direction: "Direction des Ressources Humaines",
  service: "Service du Personnel",
  demandeur: "Test Demandeur",
};

const utilisateur: User = {
  id: "demandeur-21",
  name: "Test Demandeur",
  email: "demandeur@example.mg",
  role: "demandeur",
  department: "DRH - Personnel",
  permissions: [],
};

describe("Mes demandes — cible de notification", () => {
  it("ouvre le détail correspondant au documentId et consomme la cible", async () => {
    fetchDemandesDetailMock.mockResolvedValue({ ok: true, demandes: [demande] });
    const cibleConsommee = vi.fn();

    render(
      <MyRequests
        user={utilisateur}
        demandeCibleId="demande-doc-21"
        onDemandeCibleConsumed={cibleConsommee}
      />
    );

    expect(await screen.findByText("Suivi de la demande")).toBeTruthy();
    expect(await screen.findAllByText("Direction des Ressources Humaines")).not.toHaveLength(0);
    await waitFor(() => expect(cibleConsommee).toHaveBeenCalledTimes(1));
  });
});
