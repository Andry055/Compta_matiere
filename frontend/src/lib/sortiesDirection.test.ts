import { describe, expect, it } from "vitest";
import { sortiesDeDirection, transfertEnSortie } from "./sortiesDirection";
import type { SortieRecord } from "./movements";
import type { TransfertRecord } from "./transferts";

const directions = [
  { nom: "Direction des Ressources Humaines", abbreviation: "DRH" },
  { nom: "Direction Financière", abbreviation: "DAF" },
];

function transfert(partiel: Partial<TransfertRecord>): TransfertRecord {
  return {
    id: "TRF-2026-004",
    reference: "TRF-2026-004",
    qrToken: "TRF-2026-004",
    date: "2026-11-10",
    direction: "Direction des Ressources Humaines",
    directionDestinataire: "Direction Financière",
    serviceSource: "Service Gestion Personnel",
    serviceDestinataire: "",
    materiel: "Table",
    materielReference: "",
    quantite: 2,
    motif: "Réaffectation",
    observation: "",
    createur: "Randriamampionona Tolotra",
    createurEmail: "tolotra.randria@mtefop.gov.mg",
    responsables: {
      responsableTransfert: "Randriamampionona Tolotra",
      depositaire: "Hery Rakotomalala",
      logistique: "Njaka Rabe",
    },
    validations: {},
    statut: "En attente",
    historique: [],
    ...partiel,
  };
}

/** Transfert entièrement validé (3 signatures). */
function transfertValide(partiel: Partial<TransfertRecord> = {}): TransfertRecord {
  return transfert({
    statut: "Validée",
    validations: {
      responsableTransfert: { date: "2026-11-10", signataire: "A" },
      depositaire: { date: "2026-11-10", signataire: "B" },
      logistique: { date: "2026-11-11", signataire: "C" },
    },
    ...partiel,
  });
}

const sortie: SortieRecord = {
  id: "s1",
  reference: "SOR-2026-001",
  dateSortie: "2026-11-08",
  materiel: "Chaise",
  categorie: "Mobilier",
  quantite: 1,
  serviceDemandeur: "Service Gestion Personnel",
  direction: "Direction des Ressources Humaines",
  beneficiaire: "Tolotra Randria",
  responsable: "Tolotra Randria",
  statut: "Validée",
  justificatif: "",
  documents: [],
};

const demandeur = {
  role: "demandeur",
  name: "Tolotra Randria",
  department: "DRH - Service Gestion Personnel",
};

describe("sortiesDeDirection — transferts de la direction", () => {
  it("n'affiche que les transferts validés partant de la direction du demandeur", () => {
    const lignes = sortiesDeDirection(
      [sortie],
      [transfertValide({})],
      demandeur,
      directions
    );
    expect(lignes.map((l) => l.reference)).toEqual(["TRF-2026-004"]);
    const ligne = lignes[0];
    expect(ligne.transfert?.reference).toBe("TRF-2026-004");
    expect(ligne.categorie).toBe("Transfert");
    expect(ligne.beneficiaire).toBe("Direction Financière");
    expect(ligne.statut).toBe("Validée");
  });

  it("n'affiche aucune sortie de stock", () => {
    const lignes = sortiesDeDirection([sortie], [], demandeur, directions);
    expect(lignes).toHaveLength(0);
  });

  it("ignore les transferts non validés (moins de 3 signatures)", () => {
    const partiel = transfert({
      validations: {
        responsableTransfert: { date: "2026-11-10", signataire: "A" },
        depositaire: { date: "2026-11-10", signataire: "B" },
      },
    });
    const lignes = sortiesDeDirection([], [partiel], demandeur, directions);
    expect(lignes).toHaveLength(0);
  });

  it("ignore les transferts des autres directions", () => {
    const autre = transfertValide({
      id: "TRF-2026-005",
      reference: "TRF-2026-005",
      direction: "Direction Logistique",
      directionDestinataire: "Direction Informatique",
    });
    const lignes = sortiesDeDirection([], [autre], demandeur, directions);
    expect(lignes).toHaveLength(0);
  });

  it("ignore les transferts reçus (direction destinataire seulement)", () => {
    const recu = transfertValide({
      id: "TRF-2026-006",
      reference: "TRF-2026-006",
      direction: "Direction Financière",
      directionDestinataire: "Direction des Ressources Humaines",
    });
    const lignes = sortiesDeDirection([], [recu], demandeur, directions);
    expect(lignes).toHaveLength(0);
  });

  it("ne restreint pas la liste pour les rôles habilités", () => {
    const lignes = sortiesDeDirection(
      [sortie],
      [transfertValide({})],
      { role: "depositaire", name: "Hery", department: "DAF - Service Comptabilité Matière" },
      directions
    );
    expect(lignes.map((l) => l.reference)).toEqual(["SOR-2026-001"]);
  });

  it("présente un transfert validé comme une sortie validée", () => {
    expect(transfertEnSortie(transfertValide()).statut).toBe("Validée");
  });
});
