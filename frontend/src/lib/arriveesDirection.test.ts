import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "./api";
import {
  arriveeDepuisSortie,
  arriveesParDemande,
  rafraichirArrivee,
} from "./arriveesDirection";
import type { SortieRecord } from "./movements";

const contexte = { department: "DRH - Service Gestion Personnel" };

function sortieValidee(): SortieRecord {
  return {
    id: "sortie-doc-1",
    reference: "SOR-2026-009",
    dateSortie: "2026-11-09",
    materiel: "Table ronde",
    categorie: "Mobilier",
    quantite: 1,
    serviceDemandeur: "Service Gestion Personnel",
    direction: "DRH",
    demandeReference: "DEM-2026-009",
    demandeur: "Tolotra Randria",
    beneficiaire: "Tolotra Randria",
    responsable: "Tolotra Randria",
    statut: "Sortie effectuée",
    magasinier_signed: true,
    depositaire_signed: true,
    logistique_signed: true,
    signataireMagasinier: "Magasinier central",
    signataireDepositaire: "Depositaire DRH",
    signataireLogistique: "Chef logistique",
    dateSignatureMagasinier: "2026-11-10T08:00:00.000Z",
    dateSignatureDepositaire: "2026-11-10T09:00:00.000Z",
    dateSignatureLogistique: "2026-11-11T10:00:00.000Z",
    dateRemise: "2026-11-11",
    justificatif: "Remise au service",
    documents: [],
    lignes: [
      {
        documentId: "ligne-1",
        designation: "Table ronde",
        quantite: 1,
        materiel: { nomenclature: "MOB-TR-01" },
        valeurUnitaire: 150000,
        montant: 150000,
      },
    ],
  } as SortieRecord;
}

describe("arrivées de la direction — demandes validées", () => {
  afterEach(() => vi.restoreAllMocks());

  it("reporte les 3 signatures de l'ordre de sortie sur l'arrivée", () => {
    const arrivee = arriveeDepuisSortie(sortieValidee());

    expect(arrivee.reference).toBe("DEM-2026-009");
    expect(arrivee.signatures).toEqual({
      depositaire: "2026-11-10T09:00:00.000Z",
      chefService1: "2026-11-10T08:00:00.000Z",
      chefService2: "2026-11-11T10:00:00.000Z",
    });
    expect(arrivee.signataires?.depositaire).toBe("Depositaire DRH");
    expect(arrivee.origine).toEqual({ type: "sortie", id: "sortie-doc-1" });
    expect(arrivee.admin?.bonLivraison).toBe("SOR-2026-009");
    expect(arrivee.lignes?.[0].pieceJustificative).toBe("SOR-2026-009");
  });

  it("n'affiche que les sorties entièrement validées de la direction", () => {
    const partielle = {
      ...sortieValidee(),
      id: "sortie-doc-2",
      demandeReference: "DEM-2026-010",
      logistique_signed: false,
      dateSignatureLogistique: undefined,
      statut: "En préparation",
    } as SortieRecord;

    const arrivees = arriveesParDemande([sortieValidee(), partielle], contexte);
    expect(arrivees.map((a) => a.reference)).toEqual(["DEM-2026-009"]);
  });

  it("relit la sortie dans Strapi avant de générer le document", async () => {
    vi.spyOn(api, "get").mockResolvedValue({
      data: {
        data: [
          {
            id: 13,
            documentId: "sortie-doc-1",
            reference: "SOR-2026-009",
            date_sortie: "2026-11-09",
            statut: "sortie_effectuee",
            magasinier_signed: true,
            depositaire_signed: true,
            logistique_signed: true,
            signataire_depositaire: "Depositaire DRH",
            date_signature_logistique: "2026-11-11T10:00:00.000Z",
            direction: { nom_direction: "DRH" },
            service: { nom_service: "Service Gestion Personnel" },
            demande: { reference: "DEM-2026-009" },
            lignes: [
              {
                documentId: "ligne-1",
                quantite: 2,
                materiel: { designation: "Table ronde", categorie: { nom: "Mobilier" } },
              },
            ],
          },
        ],
      },
    } as never);

    const fraiche = await rafraichirArrivee(arriveeDepuisSortie(sortieValidee()));

    expect(api.get).toHaveBeenCalledWith(
      "/api/sorties",
      expect.objectContaining({
        params: expect.objectContaining({ "filters[documentId][$eq]": "sortie-doc-1" }),
      })
    );
    expect(fraiche.reference).toBe("DEM-2026-009");
    expect(fraiche.signatures?.chefService2).toBe("2026-11-11T10:00:00.000Z");
    expect(fraiche.signataires?.depositaire).toBe("Depositaire DRH");
    expect(fraiche.quantite).toBe(2);
  });
});
