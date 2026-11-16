// @vitest-environment jsdom
//
// Le chef logistique doit être branché au flux SSE : quand le dépositaire pose
// la signature 2, le serveur émet `ordre_a_autoriser` et la cloche du
// logistique doit recevoir la notification (icône) + le toast.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, waitFor } from "@testing-library/react";
import App from "../../App";

vi.mock("../../lib/api", () => ({
  clearStrapiSession: vi.fn(),
  fetchNotificationsOutbox: vi.fn(async () => []),
  fetchSessionRole: vi.fn(async () => null),
  getStrapiJwt: vi.fn(() => "fake-jwt"),
  getStrapiAuthUser: vi.fn(() => null),
}));

vi.mock("../../lib/session", () => ({
  mapStrapiUser: vi.fn(() => null),
}));

vi.mock("../../lib/sseNotifications", () => ({
  connectSSE: vi.fn(),
  disconnectSSE: vi.fn(),
  onSSEEvent: vi.fn(),
}));

vi.mock("../../lib/notifications", () => ({
  pushRealtimeNotification: vi.fn(),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("../../components/AuthGuard", () => ({
  AuthGuard: ({ children }: { children: any }) => <>{children}</>,
}));

vi.mock("../../components/DashboardLayout", () => ({
  DashboardLayout: ({ children }: { children: any }) => <>{children}</>,
}));

vi.mock("../../components/StaffDashboardLayout", () => ({
  StaffDashboardLayout: ({ children }: { children: any }) => <>{children}</>,
}));

vi.mock("../../components/LoginScreen", () => ({
  LoginScreen: () => <div>LoginScreen</div>,
}));

import { connectSSE, onSSEEvent } from "../../lib/sseNotifications";
import { pushRealtimeNotification } from "../../lib/notifications";
import { toast } from "sonner";

const logistiqueUser = {
  id: "5",
  strapiId: 5,
  name: "Chef Logistique Test",
  email: "logistique@test.com",
  role: "logistique",
  department: "DRH",
  permissions: [],
  directionId: "d_drh",
};

let sseCallback: ((event: any) => void) | null = null;

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("currentUser", JSON.stringify(logistiqueUser));
  localStorage.setItem("loginTime", Date.now().toString());

  // jsdom de cet environnement n'implémente pas matchMedia (thème système).
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: () => ({
      matches: false,
      media: "",
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    }),
  });

  sseCallback = null;
  vi.mocked(onSSEEvent).mockImplementation((callback: (event: any) => void) => {
    sseCallback = callback;
    return vi.fn();
  });
});

afterEach(() => {
  cleanup();
  localStorage.clear();
});

describe("App.tsx — notification SSE « ordre à autoriser » du logistique", () => {
  it("connecte le SSE pour le chef logistique", async () => {
    render(<App />);
    await waitFor(() => expect(connectSSE).toHaveBeenCalled());
  });

  it("affiche la notification et le toast quand le dépositaire a signé", async () => {
    render(<App />);
    await waitFor(() => expect(sseCallback).not.toBeNull());

    sseCallback!({
      type: "ordre_a_autoriser",
      data: {
        sortieId: "sor-42",
        reference: "SOR-2026-042",
        date_heure: "2026-11-13T10:15:00.000Z",
        message:
          "L'ordre de sortie (SOR-2026-042) a été signé par le dépositaire et attend votre autorisation (signature 3).",
      },
    });

    expect(pushRealtimeNotification).toHaveBeenCalledWith(
      "sortie",
      expect.stringContaining("SOR-2026-042"),
      "2026-11-13T10:15:00.000Z",
      "ordre_a_autoriser-sor-42",
      "logistique",
      undefined,
      "sor-42"
    );
    expect(toast.success).toHaveBeenCalledWith(
      "Ordre à autoriser",
      expect.objectContaining({ description: expect.stringContaining("SOR-2026-042") })
    );
  });
});
