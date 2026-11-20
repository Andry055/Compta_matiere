// ---------------------------------------------------------------------------
// PAGE « SORTIES » DU DEMANDEUR — sorties + transferts de SA direction
//
// Un transfert n'est pas une sortie de stock : le matériel change seulement de
// direction. Mais, vu du demandeur, il constitue bien une sortie de SA
// direction : il doit donc apparaître dans la page Sorties.
//
// Règle de périmètre : pour le Demandeur, la page ne montre QUE les transferts
// VALIDÉS (3 signatures) PARTANT de sa direction — pas les sorties de stock,
// pas les transferts des autres directions, pas ceux qu'il reçoit. Les autres
// profils (dépositaire, magasinier, logistique, comptable, admin) gardent la
// liste des sorties telle quelle.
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
  const quantite = Number(t.quantite) || 0;
  const valeurUnitaire = Number(t.valeurUnitaire) || 0;
  const montant = Math.round(quantite * valeurUnitaire * 100) / 100;

  return {
    id: idLigneTransfert(t),
    reference: t.reference,
    dateSortie: t.date,
    materiel: t.materiel,
    categorie: "Transfert",
    quantite,
    serviceDemandeur: t.serviceSource,
    direction: t.direction,
    beneficiaire: directionDestinataireDe(t),
    responsable: t.createur,
    statut: getStatutTransfertAffiche(t) === "Validée" ? "Validée" : "En préparation",
    justificatif: "",
    documents: [],
    dansMonPerimetre: true,
    // Ligne matérielle synthétique : nomenclature et montant viennent des
    // valeurs du transfert, elles-mêmes reliées à la base. Les tableaux
    // (mini-journal, sorties) réutilisent ainsi les mêmes helpers que pour
    // une sortie de stock.
    lignes: [
      {
        documentId: `transfert-ligne-${t.id}`,
        designation: t.materiel,
        quantite,
        valeurUnitaire,
        montant,
        materiel: {
          designation: t.materiel,
          nomenclature: t.nomenclature || null,
        },
      },
    ],
    transfert: t,
  };
}

/**
 * Lignes de la page Sorties : les sorties du périmètre habituel pour les rôles
 * habilités ; pour un demandeur, UNIQUEMENT les transferts validés partant de
 * sa direction (aucune sortie de stock), triés par date décroissante.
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
  if (libelles.length === 0) return [];

  // Demandeur : pas de sorties de stock, seulement SES transferts validés.
  return (transferts || [])
    .filter(
      (t) =>
        libelleDeDirection(t.direction, libelles) &&
        getStatutTransfertAffiche(t) === "Validée"
    )
    .map(transfertEnSortie)
    .sort((a, b) => (b.dateSortie || "").localeCompare(a.dateSortie || ""));
}
