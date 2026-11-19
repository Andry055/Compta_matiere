// @vitest-environment jsdom
//
// La veille réseau (navigateur hors ligne / retour de l'onglet) s'appuie sur
// `window` et `document` : l'environnement jsdom est donc nécessaire.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class MockEventSource {
  static CONNECTING = 0;
  static OPEN = 1;
  static instances: MockEventSource[] = [];

  readyState = MockEventSource.CONNECTING;
  onopen: (() => void) | null = null;
  onerror: (() => void) | null = null;
  url: string;
  eventTypes: string[] = [];

  constructor(url: string) {
    this.url = url;
    MockEventSource.instances.push(this);
  }

  addEventListener(type: string) {
    this.eventTypes.push(type);
  }

  close() {
    this.readyState = 2;
  }

  open() {
    this.readyState = MockEventSource.OPEN;
    this.onopen?.();
  }

  fail() {
    this.onerror?.();
  }
}

function setOnline(valeur: boolean) {
  Object.defineProperty(window.navigator, "onLine", {
    configurable: true,
    get: () => valeur,
  });
}

function setVisibility(valeur: DocumentVisibilityState) {
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => valeur,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  setOnline(true);
  setVisibility("visible");
  vi.stubGlobal("EventSource", MockEventSource);
  MockEventSource.instances = [];
});

afterEach(async () => {
  const { disconnectSSE } = await import("./sseNotifications");
  disconnectSSE();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("reconnexion SSE", () => {
  it("écoute les notifications de transfert validé", async () => {
    const { connectSSE } = await import("./sseNotifications");
    connectSSE(42, "test-jwt");

    expect(MockEventSource.instances[0].eventTypes).toContain("transfert_valide");
  });

  it("réessaie avec un délai progressif et reprend après une coupure du backend", async () => {
    const { connectSSE } = await import("./sseNotifications");
    connectSSE(42, "test-jwt");

    MockEventSource.instances[0].fail();
    await vi.advanceTimersByTimeAsync(999);
    expect(MockEventSource.instances).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(MockEventSource.instances).toHaveLength(2);

    MockEventSource.instances[1].fail();
    await vi.advanceTimersByTimeAsync(1999);
    expect(MockEventSource.instances).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(MockEventSource.instances).toHaveLength(3);

    MockEventSource.instances[2].open();
    MockEventSource.instances[2].fail();
    await vi.advanceTimersByTimeAsync(1000);
    expect(MockEventSource.instances).toHaveLength(4);
  });

  it("ne tente rien hors ligne et reprend dès le retour du réseau", async () => {
    setOnline(false);
    const { connectSSE } = await import("./sseNotifications");
    connectSSE(42, "test-jwt");

    // Aucun EventSource ouvert : pas de rafale de ERR_CONNECTION_REFUSED.
    expect(MockEventSource.instances).toHaveLength(0);

    setOnline(true);
    window.dispatchEvent(new Event("online"));

    expect(MockEventSource.instances).toHaveLength(1);
  });

  it("reprend immédiatement quand l'onglet redevient visible", async () => {
    const { connectSSE } = await import("./sseNotifications");
    connectSSE(42, "test-jwt");
    MockEventSource.instances[0].fail();

    // La reconnexion différée (1 s) n'est pas encore échue.
    expect(MockEventSource.instances).toHaveLength(1);

    setVisibility("visible");
    document.dispatchEvent(new Event("visibilitychange"));

    expect(MockEventSource.instances).toHaveLength(2);
  });

  it("conserve les abonnés après une déconnexion / reconnexion", async () => {
    const { connectSSE, disconnectSSE, onSSEEvent } = await import(
      "./sseNotifications"
    );
    const recus: string[] = [];
    onSSEEvent((event) => recus.push(event.type));

    connectSSE(42, "test-jwt");
    disconnectSSE();
    connectSSE(42, "test-jwt");

    // Un seul flux vivant : la connexion précédente a été fermée.
    expect(MockEventSource.instances).toHaveLength(2);
    expect(MockEventSource.instances[0].readyState).toBe(2);

    const dernier = MockEventSource.instances[1] as unknown as {
      onmessage?: (event: { type: string; data: string }) => void;
    };
    dernier.onmessage?.({ type: "nouvelle_demande", data: "{}" });

    expect(recus).toEqual(["nouvelle_demande"]);
  });

  it("annule une reconnexion différée à la déconnexion", async () => {
    const { connectSSE, disconnectSSE } = await import("./sseNotifications");
    connectSSE(42, "test-jwt");
    MockEventSource.instances[0].fail();

    disconnectSSE();
    await vi.advanceTimersByTimeAsync(30000);

    expect(MockEventSource.instances).toHaveLength(1);
  });
});
