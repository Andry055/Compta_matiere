// @vitest-environment jsdom
//
// CONNEXION STRAPI — classification des échecs.
//
// Strapi répond 400 « Invalid identifier or password » quand l'identifiant ou
// le mot de passe est faux. Cet échec doit être présenté comme un refus
// d'identifiants, pas comme une panne réseau (« Serveur indisponible »).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api, strapiLogin } from "./api";

let adapter: ReturnType<typeof vi.fn>;

beforeEach(() => {
  localStorage.clear();
  adapter = vi.fn();
  api.defaults.adapter = adapter as any;
});

afterEach(() => {
  api.defaults.adapter = undefined as any;
  vi.restoreAllMocks();
});

describe("strapiLogin — classification", () => {
  it("un 400 d'identifiants est un échec d'authentification, pas un problème réseau", async () => {
    adapter.mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 400,
        data: { error: { message: "Invalid identifier or password" } },
      },
    });

    const resultat = await strapiLogin("inconnu@test.mg", "mauvais");

    expect(resultat).toEqual({ ok: false, code: "auth_echec", status: 400 });
  });

  it("un 403 reste un refus d'authentification (compte bloqué ou non confirmé)", async () => {
    adapter.mockRejectedValue({
      isAxiosError: true,
      response: { status: 403, data: { error: { message: "Forbidden" } } },
    });

    const resultat = await strapiLogin("bloque@test.mg", "motdepasse");

    expect(resultat).toEqual({ ok: false, code: "auth_echec", status: 403 });
  });

  it("l'identifiant est envoyé sans espaces involontaires", async () => {
    adapter.mockImplementation(async (config: any) => {
      expect(JSON.parse(config.data)).toEqual({
        identifier: "x@test.mg",
        password: " secret ",
      });
      return {
        status: 200,
        statusText: "OK",
        headers: {},
        config,
        data: {
          jwt: "jeton-test",
          user: { id: 1, username: "Test", email: "x@test.mg" },
        },
      };
    });

    await strapiLogin("  x@test.mg  ", " secret ");

    expect(adapter).toHaveBeenCalledTimes(1);
  });

  it("une erreur sans réponse HTTP est classée réseau", async () => {
    adapter.mockRejectedValue({ isAxiosError: true, response: undefined });

    const resultat = await strapiLogin("x@test.mg", "y");

    expect(resultat).toEqual({ ok: false, code: "reseau" });
  });

  it("une réponse 200 avec jeton ouvre la session", async () => {
    adapter.mockResolvedValue({
      status: 200,
      statusText: "OK",
      headers: {},
      config: {},
      data: {
        jwt: "jeton-test",
        user: { id: 1, username: "Test", email: "x@test.mg" },
      },
    });

    const resultat = await strapiLogin("x@test.mg", "y");

    expect(resultat.ok).toBe(true);
    if (resultat.ok) expect(resultat.jwt).toBe("jeton-test");
    expect(localStorage.getItem("strapi_jwt")).toBe("jeton-test");
  });
});
