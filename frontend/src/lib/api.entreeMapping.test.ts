// @vitest-environment jsdom
//
// Chaîne « base Strapi → écran → document » de l'Ordre d'entrée :
//  - `mapEntree` ne relit plus les informations administratives supprimées
//    (facture, chapitre, journal, SOA, motif, pièce) ;
//  - `fetchEntreeParId` relit UNE entrée avant la génération PDF/Excel.

import { afterEach, describe, expect, it, vi } from "vitest";
import { api, fetchEntreeParId, fetchEntreesDetail } from "./api";

const ROW_ENTREE = {
  id: 8,
  documentId: "ent-8",
  reference: "ENT-2026-008",
  date_entree: "2026-11-09",
  statut: "validee",
  numero_facture: null,
  bon_livraison: "010",
  date_bon_livraison: "2026-11-09",
  total: 10_000_000,
  fournisseur: { nom: "Réforme" },
  direction: { documentId: "dir-log", nom_direction: "Direction Logistique" },
  service: { documentId: "srv-mag", nom_service: "Service Magasin" },
  lignes: [
    {
      id: 1,
      documentId: "ligne-1",
      numero_ordre: 1,
      designation: "KIA",
      unite: "unité",
      quantite: 1,
      valeur_unitaire: 10_000_000,
      montant: 10_000_000,
      observations: "rien",
    },
  ],
};

afterEach(() => vi.restoreAllMocks());

describe("mapEntree — informations administratives supprimées", () => {
  it("ne relit plus les champs administratifs supprimés", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: { data: [ROW_ENTREE] },
    } as never);

    const resultat = await fetchEntreesDetail();
    expect(resultat.ok).toBe(true);
    if (!resultat.ok) return;
    const entree = resultat.entrees[0];

    expect(entree.direction).toBe("Direction Logistique");
    expect(entree.service).toBe("Service Magasin");
    expect(entree.admin?.numeroOrdreJournal).toBe("");
    expect(entree.admin?.pieceJustificative).toBe("");
    expect(entree.admin?.motifEntree).toBe("");
    expect(entree.admin?.numeroChapitre).toBe("");
    expect(entree.admin?.libelleChapitre).toBe("");
    expect(entree.admin?.subdivisionChapitre).toBe("");
    expect(entree.admin?.soa).toBe("");
    expect(entree.admin?.dateFacture).toBe("");
    expect(entree.admin?.bonLivraison).toBe("010");
    expect(entree.lignes?.[0].designation).toBe("KIA");
    expect(entree.lignes?.[0].montant).toBe(10_000_000);
  });

  it("ignore d'éventuelles anciennes valeurs administratives renvoyées par l'API", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: {
        data: [
          {
            ...ROW_ENTREE,
            numero_ordre_journal: "J-2026-008",
            piece_justificative: "FAC-2026-010",
            motif_entree: "Achat",
            numero_chapitre: "61-01",
            libelle_chapitre: "Matériel informatique",
            subdivision_chapitre: "61-01-03",
            soa: "00-32-0-110-00000",
            date_facture: "2026-11-08",
          },
        ],
      },
    } as never);

    const resultat = await fetchEntreesDetail();
    if (!resultat.ok) throw new Error("lecture impossible");
    const admin = resultat.entrees[0].admin;

    expect(admin?.numeroOrdreJournal).toBe("");
    expect(admin?.pieceJustificative).toBe("");
    expect(admin?.motifEntree).toBe("");
    expect(admin?.numeroChapitre).toBe("");
    expect(admin?.libelleChapitre).toBe("");
    expect(admin?.subdivisionChapitre).toBe("");
    expect(admin?.soa).toBe("");
    expect(admin?.dateFacture).toBe("");
  });

  it("demande et mappe toutes les lignes matérielles pour le mini-journal", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: {
        data: [
          {
            ...ROW_ENTREE,
            lignes: [
              ...ROW_ENTREE.lignes,
              {
                id: 2,
                documentId: "ligne-2",
                numero_ordre: 2,
                designation: "Imprimante",
                unite: "pièce",
                quantite: 3,
                valeur_unitaire: 250_000,
                montant: 750_000,
              },
            ],
          },
        ],
      },
    } as never);

    const resultat = await fetchEntreesDetail();
    expect(resultat.ok).toBe(true);
    if (!resultat.ok) return;

    expect(resultat.entrees[0].lignes?.map(({ designation, quantite }) => ({
      designation,
      quantite,
    }))).toEqual([
      { designation: "KIA", quantite: 1 },
      { designation: "Imprimante", quantite: 3 },
    ]);
    const params = get.mock.calls[0][1]?.params as {
      populate: { lignes: { populate: Record<string, unknown> } };
    };
    expect(params.populate.lignes.populate).toHaveProperty("materiel");
  });
});

describe("fetchEntreeParId — relecture avant génération du document", () => {
  it("appelle GET /api/entrees/:id avec les relations nécessaires au document", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({
      data: { data: ROW_ENTREE },
    } as never);

    const entree = await fetchEntreeParId("ent-8");

    expect(get).toHaveBeenCalledTimes(1);
    const [chemin, options] = get.mock.calls[0];
    expect(chemin).toBe("/api/entrees/ent-8");
    const params = (options as { params: Record<string, unknown> }).params;
    expect(JSON.stringify(params.populate)).toContain("direction");
    expect(JSON.stringify(params.populate)).toContain("service");
    expect(JSON.stringify(params.populate)).toContain("lignes");
    expect(entree.reference).toBe("ENT-2026-008");
    expect(entree.admin?.pieceJustificative).toBe("");
  });
});
