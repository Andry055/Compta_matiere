// Règle pure : un ordre attend la signature 2 (dépositaire) exactement quand
// le magasinier a validé la préparation (signature 1 posée) et que le
// dépositaire n'a pas encore signé.
import { describe, expect, it } from "vitest";
import { estASignerParDepositaire } from "./sortieControle";
import type { SortieRecord } from "./movements";

function ordre(p: Partial<SortieRecord>): SortieRecord {
  return {
    id: "sor-1",
    reference: "SOR-2026-001",
    dateSortie: "2026-11-13",
    materiel: "—",
    categorie: "—",
    quantite: 0,
    serviceDemandeur: "—",
    direction: "—",
    beneficiaire: "—",
    responsable: "—",
    statut: "En préparation",
    justificatif: "PV.pdf",
    documents: [],
    magasinier_signed: false,
    depositaire_signed: false,
    logistique_signed: false,
    ...p,
  };
}

describe("estASignerParDepositaire", () => {
  it("vrai quand le magasinier a signé et que le dépositaire n'a pas signé", () => {
    expect(
      estASignerParDepositaire(ordre({ magasinier_signed: true }))
    ).toBe(true);
  });

  it("faux tant que le magasinier n'a pas validé la préparation", () => {
    expect(estASignerParDepositaire(ordre({}))).toBe(false);
  });

  it("faux une fois la signature 2 posée (l'alerte doit disparaître)", () => {
    expect(
      estASignerParDepositaire(
        ordre({ magasinier_signed: true, depositaire_signed: true })
      )
    ).toBe(false);
  });

  it("faux pour un ordre hors préparation", () => {
    expect(
      estASignerParDepositaire(
        ordre({ statut: "Validée", magasinier_signed: true })
      )
    ).toBe(false);
  });
});
