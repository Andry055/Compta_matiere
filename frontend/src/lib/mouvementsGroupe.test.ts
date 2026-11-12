import { describe, expect, it } from "vitest";
import { grouperMouvements } from "./movements";
import type { MouvementRecord } from "./api";

/**
 * Règle : la liste des Mouvements affiche UNE ligne par pièce (sortie ou
 * entrée), pas une ligne par trace. Une demande de quantité 1 produit un ordre
 * → une seule ligne, les traces restant dans « Détails ».
 */
function trace(
  partial: Partial<MouvementRecord> & { id: number },
): MouvementRecord {
  return {
    reference: "SOR-2026-009",
    type: "Sortie",
    equipement: "—",
    direction: "",
    agent: "—",
    date: "2026-11-11",
    heure: "",
    statut: "En attente",
    action: "",
    quantite: 1,
    observations: "",
    ...partial,
  };
}

describe("grouperMouvements", () => {
  it("regroupe les traces d'une même pièce en UNE ligne", () => {
    const groupes = grouperMouvements([
      trace({
        id: 5,
        agent: "Chef logistique",
        statut: "Validé",
        action: "Signature logistique",
        equipement: "Table ronde",
        heure: "10:51",
      }),
      trace({ id: 4, agent: "Dépositaire", action: "Signature dépositaire", heure: "10:47" }),
      trace({ id: 3, agent: "Magasinier", action: "Sortie créée", heure: "10:42" }),
    ]);

    expect(groupes).toHaveLength(1);
    expect(groupes[0].traces).toHaveLength(3);
    // L'état affiché est celui de la trace la plus récente (ordre de l'API).
    expect(groupes[0].agent).toBe("Chef logistique");
    expect(groupes[0].statut).toBe("Validé");
    expect(groupes[0].action).toBe("Signature logistique");
    expect(groupes[0].heure).toBe("10:51");
    // Le matériel vient de la trace qui en porte un (pas des signatures).
    expect(groupes[0].equipement).toBe("Table ronde");
  });

  it("sépare deux pièces et conserve leur ordre d'apparition", () => {
    const groupes = grouperMouvements([
      trace({ id: 9, reference: "SOR-2026-009" }),
      trace({ id: 8, reference: "ENT-2026-010", type: "Arrivée matériel" }),
      trace({ id: 7, reference: "SOR-2026-009" }),
    ]);

    expect(groupes.map((groupe) => groupe.cle)).toEqual([
      "SOR-2026-009",
      "ENT-2026-010",
    ]);
    expect(groupes[0].traces.map((t) => t.id)).toEqual([9, 7]);
  });

  it("laisse seule une trace sans référence", () => {
    const groupes = grouperMouvements([
      trace({ id: 1, reference: "—" }),
      trace({ id: 2, reference: "—" }),
    ]);

    expect(groupes).toHaveLength(2);
    expect(groupes[0].cle).toBe("mouvement-1");
    expect(groupes[1].cle).toBe("mouvement-2");
  });

  it("dédoublonne les matériels et retombe sur « — » sans équipement", () => {
    expect(
      grouperMouvements([
        trace({ id: 1, equipement: "Table ronde" }),
        trace({ id: 2, equipement: "Table ronde" }),
      ])[0].equipement,
    ).toBe("Table ronde");

    expect(
      grouperMouvements([trace({ id: 3, equipement: "—" })])[0].equipement,
    ).toBe("—");
  });

  it("prend la première direction renseignée parmi les traces", () => {
    const groupes = grouperMouvements([
      trace({ id: 1, direction: "" }),
      trace({ id: 2, direction: "Direction Logistique" }),
    ]);

    expect(groupes[0].direction).toBe("Direction Logistique");
  });
});
