// @vitest-environment jsdom
//
// Notifications « transfert » dans la cloche (Dépositaire 2/3, Chef logistique 3/3) :
//   T1 un clic sur la notification OUVRE la rubrique Transferts ;
//   T2 ce même clic la SUPPRIME de la liste (elle ne reste pas en « lue »).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NotificationBell } from "./NotificationBell";
import {
  pushNotification,
  pushRealtimeNotification,
} from "../lib/notifications";
import type { EntreeRecord } from "../lib/movements";
import type { User } from "../App";

vi.mock("../lib/api", () => ({
  fetchEntrees: vi.fn(async () => [] as EntreeRecord[]),
  countSortiesPourPreparation: vi.fn(async () => 0),
  fetchOrdresPourAlertes: vi.fn(async () => []),
  countSortiesAAutoriser: vi.fn(async () => 0),
  fetchOrdresAAutoriser: vi.fn(async () => []),
  countSortiesASignerDepositaire: vi.fn(async () => 0),
  fetchOrdresASignerDepositaire: vi.fn(async () => []),
  fetchAllSortiesOrThrow: vi.fn(async () => []),
  fetchOrdresValidesPourDepositaire: vi.fn(async () => []),
}));

afterEach(cleanup);
beforeEach(() => localStorage.clear());

const depositaire = {
  id: "u1",
  name: "Rakotomalala Hery",
  email: "hery@example.mg",
  role: "depositaire",
  department: "Direction des Ressources Humaines",
  permissions: [],
} as unknown as User;

const rolesDestinataires: User["role"][] = [
  "depositaire",
  "magasinier",
  "logistique",
  "demandeur",
  "comptable",
];

function pousserTransfert(reference: string) {
  pushNotification(
    "depositaire",
    "transfert",
    `Nouveau transfert ${reference}`,
    `Ordinateurs portables HP ×1 — DRH → DAF.`
  );
}

describe("Cloche — notification de transfert", () => {
  it("T1 : un clic ouvre la rubrique Transferts", async () => {
    pousserTransfert("TRF-2026-001");
    const ouvrirTransferts = vi.fn();

    render(<NotificationBell user={depositaire} onOpenTransfert={ouvrirTransferts} />);
    fireEvent.click(screen.getByTitle("Mes notifications"));

    const ligne = await screen.findByText(/Nouveau transfert TRF-2026-001/);
    fireEvent.click(ligne);

    expect(ouvrirTransferts).toHaveBeenCalledTimes(1);
  });

  it("T3 : un clic transmet le transfert visé pour ouvrir sa fiche", async () => {
    pushRealtimeNotification(
      "transfert",
      "Transfert TRF-2026-006 — Onduleur APC 1500VA (1 unité(s)) attend votre validation (2/3).",
      new Date().toISOString(),
      "transfert-TRF-2026-006-depositaire-2",
      "depositaire",
      undefined,
      undefined,
      undefined,
      { documentId: "doc-006", reference: "TRF-2026-006" }
    );
    const ouvrirTransferts = vi.fn();

    render(<NotificationBell user={depositaire} onOpenTransfert={ouvrirTransferts} />);
    fireEvent.click(screen.getByTitle("Mes notifications"));

    const ligne = await screen.findByText(/TRF-2026-006 — Onduleur APC/);
    fireEvent.click(ligne);

    expect(ouvrirTransferts).toHaveBeenCalledWith({
      documentId: "doc-006",
      reference: "TRF-2026-006",
    });
  });

  it.each(rolesDestinataires)(
    "affiche le transfert validé dans la cloche du rôle destinataire %s",
    async (role) => {
      pushRealtimeNotification(
        "transfert",
        "Le transfert TRF-2026-010 est validé et arrive dans votre direction.",
        "2026-11-17T10:00:00.000Z",
        `transfert-valide-doc-010`,
        role,
        undefined,
        undefined,
        "Direction des Finances",
        { documentId: "doc-010", reference: "TRF-2026-010" }
      );
      const ouvrirTransferts = vi.fn();

      render(
        <NotificationBell
          user={{ ...depositaire, role }}
          onOpenTransfert={ouvrirTransferts}
        />
      );
      fireEvent.click(screen.getByTitle("Mes notifications"));

      const ligne = await screen.findByText(
        "Le transfert TRF-2026-010 est validé et arrive dans votre direction."
      );
      fireEvent.click(ligne);

      expect(ouvrirTransferts).toHaveBeenCalledWith({
        documentId: "doc-010",
        reference: "TRF-2026-010",
      });
    }
  );

  it("T2 : la notification cliquée disparaît de la liste", async () => {
    pousserTransfert("TRF-2026-002");
    const ouvrirTransferts = vi.fn();

    render(<NotificationBell user={depositaire} onOpenTransfert={ouvrirTransferts} />);
    fireEvent.click(screen.getByTitle("Mes notifications"));

    const ligne = await screen.findByText(/Nouveau transfert TRF-2026-002/);
    fireEvent.click(ligne);

    await waitFor(() =>
      expect(screen.queryByText(/Nouveau transfert TRF-2026-002/)).toBeNull()
    );
    expect(screen.getByTitle("Mes notifications").textContent).toContain("3");
  });
});
