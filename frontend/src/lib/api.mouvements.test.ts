import { afterEach, describe, expect, it, vi } from "vitest";
import { api, fetchMouvements, mapMouvement } from "./api";

afterEach(() => vi.restoreAllMocks());

describe("fetchMouvements — lecture de la base Strapi", () => {
  it("mappe les traces reçues depuis la base", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: {
        data: [
          {
            id: 12,
            documentId: "mouvement-12",
            reference: "ENT-2026-012",
            type: "entree",
            date_mouvement: "2026-11-09",
            utilisateur: "Agent Logistique",
            action: "Signature chef service 2",
            materiel: "Ordinateur portable",
            quantite: 2,
            statut: "verifiee",
            entree: { direction: { nom_direction: "Direction Informatique" } },
          },
        ],
      },
    } as never);

    await expect(fetchMouvements()).resolves.toMatchObject([
      {
        id: 12,
        documentId: "mouvement-12",
        reference: "ENT-2026-012",
        type: "Arrivée matériel",
        equipement: "Ordinateur portable",
        direction: "Direction Informatique",
        agent: "Agent Logistique",
        statut: "Vérifiée",
      },
    ]);
    expect(api.get).toHaveBeenCalledWith(
      "/api/mouvements",
      expect.objectContaining({ params: expect.objectContaining({ sort: "createdAt:desc" }) }),
    );
  });

  it("restitue le libellé exact du statut enregistré en base", () => {
    const base = {
      id: 1,
      reference: "SOR-2026-012",
      type: "sortie",
      date_mouvement: "2026-11-13",
    } as unknown as Parameters<typeof mapMouvement>[0];

    expect(mapMouvement({ ...base, statut: "en_preparation" }).statut).toBe(
      "En préparation"
    );
    expect(mapMouvement({ ...base, statut: "sortie_effectuee" }).statut).toBe(
      "Sortie effectuée"
    );
  });

  it("utilise la requête simple si le peuplement des relations échoue", async () => {
    const get = vi
      .spyOn(api, "get")
      .mockRejectedValueOnce(new Error("populate refusé"))
      .mockResolvedValueOnce({ data: { data: [] } } as never);

    await expect(fetchMouvements()).resolves.toEqual([]);
    expect(get).toHaveBeenCalledTimes(2);
  });

  it("remonte l'erreur serveur si les deux lectures échouent", async () => {
    const erreurServeur = new Error("Permission de lecture refusée");
    const get = vi
      .spyOn(api, "get")
      .mockRejectedValueOnce(new Error("populate refusé"))
      .mockRejectedValueOnce(erreurServeur);

    await expect(fetchMouvements()).rejects.toBe(erreurServeur);
    expect(get).toHaveBeenCalledTimes(2);
  });
});
