// @vitest-environment jsdom
//
// Espace Personnel : le bouton « Consulter Journal » et l'entrée de navigation
// « Journal Comptable » doivent réellement afficher le registre, et la cloche
// du bandeau est la cloche partagée (plus de badge statique).
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

const dashMock = vi.hoisted(() => ({
  entrees: [],
  sorties: [],
  demandes: [],
  nbFournisseurs: null,
  isLoading: false,
  isRefreshing: false,
  messageErreur: null,
  refresh: vi.fn(),
}));

vi.mock("../lib/useDashboardLive", () => ({
  useDashboardLive: () => dashMock,
}));

vi.mock("./MaterialEntryModal", () => ({ MaterialEntryModal: () => null }));
vi.mock("./MaterialExitModal", () => ({ MaterialExitModal: () => null }));
vi.mock("./Journal", () => ({
  Journal: () => <div>REGISTRE COMPLET</div>,
}));
vi.mock("./NotificationBell", () => ({
  NotificationBell: () => <button type="button">cloche-partagee</button>,
}));
vi.mock("./ThemeToggle", () => ({ ThemeToggle: () => null }));
vi.mock("./BoutonDeconnexion", () => ({
  BoutonDeconnexion: () => null,
}));

import { StaffDashboardLayout } from "./StaffDashboardLayout";

afterEach(cleanup);

const utilisateur = {
  id: 1,
  name: "Ravaomanana Nirina",
  role: "staff",
  department: "DAF - Service Budget",
} as never;

describe("Espace Personnel — accès au journal", () => {
  it("ouvre le registre depuis l'action rapide « Consulter Journal »", () => {
    render(<StaffDashboardLayout user={utilisateur} onLogout={() => {}} />);

    fireEvent.click(screen.getByText("Ouvrir le journal"));

    expect(screen.getByText("REGISTRE COMPLET")).toBeTruthy();
  });

  it("ouvre le registre depuis la navigation latérale", () => {
    render(<StaffDashboardLayout user={utilisateur} onLogout={() => {}} />);

    fireEvent.click(screen.getByText("Journal Comptable"));

    expect(screen.getByText("REGISTRE COMPLET")).toBeTruthy();
  });

  it("affiche la cloche de notifications partagée", () => {
    render(<StaffDashboardLayout user={utilisateur} onLogout={() => {}} />);

    expect(screen.getByText("cloche-partagee")).toBeTruthy();
  });
});
