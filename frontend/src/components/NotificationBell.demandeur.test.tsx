// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { NotificationBell } from "./NotificationBell";
import { pushRealtimeNotification } from "../lib/notifications";
import type { EntreeRecord } from "../lib/movements";
import type { User } from "../App";

vi.mock("../lib/api", () => ({
  fetchEntrees: vi.fn(async () => [] as EntreeRecord[]),
  countSortiesPourPreparation: vi.fn(async () => 0),
  fetchOrdresPourAlertes: vi.fn(async () => []),
  countSortiesAAutoriser: vi.fn(async () => 0),
  fetchOrdresAAutoriser: vi.fn(async () => []),
  fetchAllSortiesOrThrow: vi.fn(async () => []),
  fetchOrdresValidesPourDepositaire: vi.fn(async () => []),
}));

afterEach(cleanup);
beforeEach(() => localStorage.clear());

const demandeur: User = {
  id: "demandeur-1",
  name: "Test Demandeur",
  email: "demandeur@example.mg",
  role: "demandeur",
  department: "DRH - Personnel",
  permissions: [],
};

describe("Cloche du demandeur", () => {
  it("ouvre la demande ciblée, affiche sa direction et masque la notification après clic", async () => {
    pushRealtimeNotification(
      "sortie",
      "Votre demande DEM-2026-001 est aboutie.",
      "2026-10-18T10:00:00.000Z",
      "demande-aboutie-dem-2026-001",
      "demandeur",
      "dem-2026-001",
      undefined,
      "Direction des Ressources Humaines"
    );
    const ouvrirDemande = vi.fn();

    render(<NotificationBell user={demandeur} onOpenDemande={ouvrirDemande} />);
    fireEvent.click(screen.getByTitle("Mes notifications"));

    const notification = await screen.findByText("Votre demande DEM-2026-001 est aboutie.");
    expect(screen.getByText("Direction : Direction des Ressources Humaines")).toBeTruthy();
    fireEvent.click(notification);

    expect(ouvrirDemande).toHaveBeenCalledWith("dem-2026-001");
    await waitFor(() =>
      expect(screen.queryByText("Votre demande DEM-2026-001 est aboutie.")).toBeNull()
    );
  });

  it("n'ajoute pas deux fois la même notification temps réel", () => {
    const notif = [
      "sortie",
      "Votre demande est aboutie.",
      "2026-10-18T10:00:00.000Z",
      "demande-aboutie-dem-2026-002",
      "demandeur",
      "dem-2026-002",
    ] as const;

    expect(pushRealtimeNotification(...notif)).toBe(true);
    expect(pushRealtimeNotification(...notif)).toBe(false);
  });
});
