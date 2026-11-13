// ---------------------------------------------------------------------------
// PAGE « SORTIES » DU DEMANDEUR — sorties + transferts de SA direction
//
// Un transfert n'est pas une sortie de stock : le matériel change seulement de
// direction. Mais, vu du demandeur, il constitue bien une sortie de SA
// direction : il doit donc apparaître dans la page Sorties.
//
// Règle de périmètre : uniquement les transferts PARTANT de la direction du
// compte (« transfert de direction »), jamais l'ensemble des transferts de
// toutes les directions. Les autres profils (dépositaire, magasinier,
// logistique, comptable, admin) gardent la liste des sorties telle quelle.
// ---------------------------------------------------------------------------

import { SortieRecord, sortiesPerimetre } from "./movements";
import {
  TransfertRecord,
  DirectionRef,
  getStatutTransfertAffiche,
  directionDestinataireDe,
  libelleDeDirection,
  libellesDirectionUtilisateur,
} from "./transferts";

/** Ligne du tableau Sorties : une sortie, ou un transfert présenté comme tel. */
export type LigneSortie = SortieRecord & {
  /** Renseigné quand la ligne provient d'un transfert (détail dédié). */
  transfert?: TransfertRecord;
};

/** Référence d'identification d'une ligne de transfert dans le tableau. */
export function idLigneTransfert(t: TransfertRecord): string {
  return `transfert-${t.id}`;
}

/**
 * Présente un transfert dans le tableau des sorties : même colonnes, statut
 * traduit dans le vocabulaire des sorties (« En préparation » tant que les
 * signatures ne sont pas complètes, « Validée » ensuite).
 */
export function transfertEnSortie(t: TransfertRecord): LigneSortie {
  return {
    id: idLigneTransfert(t),
    reference: t.reference,
    dateSortie: t.date,
    materiel: t.materiel,
    categorie: "Transfert",
    quantite: t.quantite,
    serviceDemandeur: t.serviceSource,
    direction: t.direction,
    beneficiaire: directionDestinataireDe(t),
    responsable: t.createur,
    statut: getStatutTransfertAffiche(t) === "Validée" ? "Validée" : "En préparation",
    justificatif: "",
    documents: [],
    dansMonPerimetre: true,
    transfert: t,
  };
}

/**
 * Lignes de la page Sorties : les sorties du périmètre habituel, plus — pour
 * un demandeur — les transferts partant de sa direction, triés par date
 * décroissante.
 */
export function sortiesDeDirection(
  records: SortieRecord[],
  transferts: TransfertRecord[],
  user?: { role?: string; name?: string; department?: string },
  directions: DirectionRef[] = []
): LigneSortie[] {
  const sorties = sortiesPerimetre(records, user);
  if (!user || user.role !== "demandeur") return sorties;

  const libelles = libellesDirectionUtilisateur(user.department, directions);
  if (libelles.length === 0) return sorties;

  const partants = (transferts || [])
    .filter((t) => libelleDeDirection(t.direction, libelles))
    .map(transfertEnSortie);

  return [...sorties, ...partants].sort((a, b) =>
    (b.dateSortie || "").localeCompare(a.dateSortie || "")
  );
}
