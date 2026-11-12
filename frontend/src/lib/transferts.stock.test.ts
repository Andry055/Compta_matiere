import { describe, expect, it } from "vitest";
import { calculerStock, TransfertRecord } from "./transferts";

function transfert(
  reference: string,
  validations: TransfertRecord["validations"]
): TransfertRecord {
  return {
    id: reference,
    reference,
    qrToken: reference,
    date: "2026-11-11",
    direction: "Direction des Ressources Humaines",
    directionDestinataire: "Direction Financière",
    serviceSource: "Service Gestion Personnel",
    serviceDestinataire: "",
    materiel: `Matériel ${reference}`,
    materielReference: "MAT-001",
    quantite: 1,
    motif: "Transfert",
    observation: "",
    createur: "Demandeur",
    createurEmail: "demandeur@example.test",
    responsables: {
      responsableTransfert: "Demandeur",
      depositaire: "Dépositaire",
    },
    validations,
    statut: "En attente",
    historique: [],
  };
}

const validation = { date: "2026-11-11T12:00:00.000Z", signataire: "Validateur" };

describe("stock après transfert", () => {
  it("n'ajoute le matériel à la direction destinataire qu'après 3/3 validations", () => {
    const stock = calculerStock([], [
      transfert("TRF-2026-001", {
        responsableTransfert: validation,
        depositaire: validation,
      }),
      transfert("TRF-2026-002", {
        responsableTransfert: validation,
        depositaire: validation,
        logistique: validation,
      }),
    ]);

    expect(stock).toEqual([
      {
        direction: "Direction Financière",
        service: "",
        materiel: "Matériel TRF-2026-002",
        reference: "MAT-001",
        quantite: 1,
      },
    ]);
  });
});
