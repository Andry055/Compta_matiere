// @vitest-environment jsdom
//
// Cloche du DÉPOSITAIRE : dès que le magasinier valide la préparation
// (signature 1), l'ordre devient une action en attente « à signer » pour le
// dépositaire. L'alerte est dérivée des données serveur (store partagé) : elle
// apparaît dès le relevé suivant et disparaît quand la signature 2 est posée.
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NotificationBell } from "./NotificationBell";
import type { User } from "../App";

vi.mock("../lib/notifications", () => ({
  dismissNotification: vi.fn(),
  getDismissedNotificationIds: vi.fn(() => []),
  getNotifications: vi.fn(() => []),
  getUnreadNotifications: vi.fn(() => []),
  markAllNotificationsRead: vi.fn(),
  markNotificationRead: vi.fn(),
}));

vi.mock("../lib/api", () => ({
  fetchEntrees: vi.fn(async () => []),
  fetchOrdresValidesPourDepositaire: vi.fn(async () => []),
  // Exports requis par le store partagé (même s'il est mocké ici).
  countSortiesPourPreparation: vi.fn(async () => 0),
  fetchOrdresPourAlertes: vi.fn(async () => []),
  countSortiesAAutoriser: vi.fn(async () => 0),
  fetchOrdresAAutoriser: vi.fn(async () => []),
  countSortiesASignerDepositaire: vi.fn(async () => 1),
  fetchOrdresASignerDepositaire: vi.fn(async () => []),
  fetchAllSortiesOrThrow: vi.fn(async () => []),
}));

// Une seule alerte « à signer » : le magasinier vient de valider SOR-2026-009.
vi.mock("../lib/sortiesActionsStore", () => {
  const state = {
    sorties: null,
    totalEnPreparation: 1,
    totalASignerDepositaire: 1,
    totalAAutoriser: null,
    alertes: [],
    alertesAutorisation: [],
    alertesDepositaire: [
      {
        ids: ["sor-9"],
        references: ["SOR-2026-009"],
        date: "2026-11-13T09:00:00.000Z",
      },
    ],
    loading: false,
    error: false,
  };
  return {
    sortiesActionsStore: {
      subscribe: (abonne: (etat: typeof state) => void) => {
        abonne(state);
        return () => {};
      },
      acquire: () => () => {},
      refresh: vi.fn(async () => {}),
      getState: () => state,
    },
  };
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

const depositaire: User = {
  id: "u-dep",
  name: "Dépositaire Test",
  email: "depositaire@example.mg",
  role: "depositaire",
  department: "Informatique",
  permissions: [],
};

describe("Cloche — notification « le magasinier a validé la sortie »", () => {
  it("affiche l'ordre à signer et compte l'action en attente", () => {
    render(<NotificationBell user={depositaire} />);

    expect(
      screen.getByTitle("Mes notifications").querySelector(".cm-num")?.textContent,
    ).toBe("1");
    fireEvent.click(screen.getByTitle("Mes notifications"));

    // Section « En attente — Dépositaire » : l'ordre validé par le magasinier.
    expect(screen.getByText(/En attente — Dépositaire/)).toBeTruthy();

    expect(
      screen.getByText("Nouvel ordre à signer : SOR-2026-009")
    ).toBeTruthy();
    expect(
      screen.getByText(
        /SOR-2026-009 a été validé par le magasinier et attend votre signature/
      )
    ).toBeTruthy();
  });

  it("ouvre l'ordre concerné dans l'espace Distribution au clic", () => {
    const onOpenSortie = vi.fn();
    render(<NotificationBell user={depositaire} onOpenSortie={onOpenSortie} />);

    fireEvent.click(screen.getByTitle("Mes notifications"));
    fireEvent.click(
      screen.getByText("Nouvel ordre à signer : SOR-2026-009")
    );

    expect(onOpenSortie).toHaveBeenCalledWith("sor-9");
  });
});
