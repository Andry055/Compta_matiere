// @vitest-environment jsdom
//
// Écran Réception : les transferts inter-directions VALIDÉS qui arrivent dans
// la direction de l'utilisateur doivent apparaître dans « À réceptionner »,
// et seulement ceux de SA direction (jamais tous les transferts).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { EcranReception } from "./EcranReception";
import type { TransfertRecord } from "@/lib/transferts";
import type { User } from "../../App";

vi.mock("@/lib/api", () => ({
  fetchSorties: vi.fn(async () => []),
  listerReceptionsPhysiques: vi.fn(async () => []),
  fetchDirections: vi.fn(async () => [
    {
      documentId: "d_drh",
      nom: "Direction des Ressources Humaines",
      abbreviation: "DRH",
    },
    {
      documentId: "d_df",
      nom: "Direction Financière",
      abbreviation: "DF",
    },
  ]),
  fetchTransferts: vi.fn(async () => []),
  creerReceptionPhysique: vi.fn(async () => ({})),
  getStrapiAuthUser: vi.fn(() => ({ username: "Agent DRH" })),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn() },
}));

import { creerReceptionPhysique, fetchTransferts } from "@/lib/api";

function transfert(
  reference: string,
  destination: string,
  signe = true
): TransfertRecord {
  return {
    id: `doc-${reference}`,
    reference,
    qrToken: reference,
    date: "2026-11-10",
    direction: "Direction Financière",
    directionDestinataire: destination,
    serviceSource: "Service Comptabilité",
    serviceDestinataire: "",
    materiel: `Matériel ${reference}`,
    materielReference: "MAT-001",
    quantite: 3,
    motif: "Transfert",
    observation: "",
    createur: "Créateur",
    createurEmail: "createur@example.test",
    responsables: {
      responsableTransfert: "Créateur",
      depositaire: "Dépositaire",
      logistique: "Logistique",
    },
    validations: signe
      ? {
          responsableTransfert: { date: "2026-11-10T10:00:00.000Z", signataire: "Créateur" },
          depositaire: { date: "2026-11-10T11:00:00.000Z", signataire: "Dépositaire" },
          logistique: { date: "2026-11-10T12:00:00.000Z", signataire: "Logistique" },
        }
      : {},
    statut: signe ? "Validée" : "En attente",
    historique: [],
  };
}

const user: User = {
  id: "u-dem",
  name: "Agent DRH",
  email: "agent@example.test",
  role: "demandeur",
  department: "DRH - Service Gestion Personnel",
  permissions: [],
};

beforeEach(() => {
  vi.mocked(fetchTransferts).mockResolvedValue([]);
  vi.mocked(creerReceptionPhysique).mockClear();
});

afterEach(cleanup);

describe("Écran Réception — transferts entrants par direction", () => {
  it("affiche uniquement les transferts validés destinés à la direction du compte", async () => {
    vi.mocked(fetchTransferts).mockResolvedValue([
      transfert("TRF-2026-001", "Direction des Ressources Humaines"),
      transfert("TRF-2026-002", "Direction Financière"),
      transfert("TRF-2026-003", "Direction des Ressources Humaines", false),
    ]);

    render(<EcranReception user={user} />);

    // Le nom complet du transfert est rapproché de l'abréviation « DRH ».
    expect(await screen.findByText("TRF-2026-001")).toBeTruthy();
    expect(screen.queryByText("TRF-2026-002")).toBeNull();
    expect(screen.queryByText("TRF-2026-003")).toBeNull();
  });

  it("enregistre la réception d'un transfert avec sa quantité autoritaire", async () => {
    vi.mocked(fetchTransferts).mockResolvedValue([
      transfert("TRF-2026-010", "Direction des Ressources Humaines"),
    ]);

    render(<EcranReception user={user} />);

    fireEvent.click(await screen.findByRole("button", { name: /Réceptionner/i }));

    await waitFor(() => {
      expect(creerReceptionPhysique).toHaveBeenCalledWith(
        expect.objectContaining({
          transfertId: "doc-TRF-2026-010",
          quantite_prevue: 3,
          quantite_recue: 3,
          statut: "conforme",
        })
      );
    });
  });
});
