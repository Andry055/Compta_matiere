// ---------------------------------------------------------------------------
// ARRIVÉES DE MATÉRIEL D'UNE DIRECTION
//
// Un même écran doit retrouver exactement les mêmes arrivées que le
// mini-journal de direction. Elles proviennent de TROIS sources :
//
//   1. les entrées de matériel saisies dans le module « Arrivée Matériel »
//      (/api/entrees) ;
//   2. les TRANSFERTS validés (3/3 signatures) dont la direction
//      DESTINATAIRE est celle de l'utilisateur — le matériel arrive chez lui ;
//   3. les DEMANDES validées : sortie signée 3/3 puis remise au demandeur.
//
// Un matériel DÉJÀ TRANSFÉRÉ vers une autre direction (transfert validé 3/3
// partant de celle du compte) n'est plus une arrivée de cette direction : sa
// quantité est retirée des lignes ci-dessus (`retirerMateriauxTransferes`).
//
// Les deux dernières sources n'existent pas dans la table `entrees` : elles
// sont converties en lignes d'arrivée pour être affichées à l'identique.
// ---------------------------------------------------------------------------

import type { EntreeRecord, SortieRecord } from "./movements";
import { splitDepartement } from "./movements";
import {
  directionDestinataireDe,
  getStatutTransfertAffiche,
  libelleDeDirection,
  libellesDirectionUtilisateur,
  type DirectionRef,
  type TransfertRecord,
} from "./transferts";
import { fetchSortieParDocumentId, fetchTransferts } from "./api";

export interface ContexteArrivees {
  /** Département du compte (« DRH - Service … », « SOFIE », …) */
  department?: string;
  /** Référentiel des directions, pour rapprocher abréviation et nom complet */
  directions?: DirectionRef[];
}

/** Quantité totale d'une sortie (somme des lignes, ou champ `quantite`). */
function quantiteSortie(s: SortieRecord): number {
  if (!s.lignes || s.lignes.length === 0) return s.quantite;
  return s.lignes.reduce((acc, l) => acc + Number(l.quantite || 0), 0);
}

/** Clé de comparaison d'un matériel (désignation) : casse et espaces ignorés. */
function cleMateriel(materiel: string | undefined): string {
  return (materiel || "").trim().toLowerCase().replace(/\s+/g, " ");
}

/** Vrai si la sortie a reçu ses 3 signatures (matériel effectivement remis). */
function sortieTroisFoisSignee(s: SortieRecord): boolean {
  return (
    s.magasinier_signed === true &&
    s.depositaire_signed === true &&
    s.logistique_signed === true
  );
}

/**
 * Une demande est considérée VALIDÉE dès que l'ordre de sortie qui la porte est
 * validé (statut « Validée » ou « Sortie effectuée »). Les 3 signatures restent
 * acceptées comme preuve : certains enregistrements anciens ont un statut qui
 * n'a pas été mis à jour alors que le circuit est complet.
 */
function demandeValidee(s: SortieRecord): boolean {
  return (
    s.statut === "Validée" ||
    s.statut === "Sortie effectuée" ||
    sortieTroisFoisSignee(s)
  );
}

/**
 * Quantités DÉJÀ SORTIES de la direction par des transferts validés, par
 * matériel (désignation). Sert à retirer des arrivées le matériel qui n'est
 * plus dans la direction.
 */
function quantitesTransferees(
  transferts: TransfertRecord[],
  libelles: string[]
): Map<string, number> {
  const quantites = new Map<string, number>();
  for (const t of transferts || []) {
    if (getStatutTransfertAffiche(t) !== "Validée") continue;
    if (!libelleDeDirection(t.direction, libelles)) continue;
    const cle = cleMateriel(t.materiel);
    if (!cle) continue;
    quantites.set(cle, (quantites.get(cle) || 0) + (Number(t.quantite) || 0));
  }
  return quantites;
}

/**
 * Retire des arrivées le matériel DÉJÀ TRANSFÉRÉ vers une autre direction :
 * un transfert validé (3/3) partant de la direction du compte consomme la
 * quantité correspondante dans ses arrivées — la ligne disparaît dès que tout
 * le matériel est parti (une partie seulement ⇒ quantité restante).
 */
export function retirerMateriauxTransferes(
  arrivees: EntreeRecord[],
  transferts: TransfertRecord[],
  { department, directions = [] }: ContexteArrivees
): EntreeRecord[] {
  const libelles = libellesDirectionUtilisateur(department, directions);
  if (libelles.length === 0) return arrivees || [];
  const restant = quantitesTransferees(transferts, libelles);
  if (restant.size === 0) return arrivees || [];

  /** Consomme la quantité transférée et renvoie la quantité encore arrivée. */
  const consommer = (materiel: string | undefined, quantite: number): number => {
    const cle = cleMateriel(materiel);
    const reste = restant.get(cle) || 0;
    if (reste <= 0) return quantite;
    const consomme = Math.min(reste, quantite);
    restant.set(cle, reste - consomme);
    return quantite - consomme;
  };

  const resultat: EntreeRecord[] = [];
  for (const arrivee of arrivees || []) {
    if (arrivee.lignes && arrivee.lignes.length > 0) {
      const lignes = arrivee.lignes
        .map((ligne) => ({
          ...ligne,
          quantite: consommer(ligne.designation, Number(ligne.quantite) || 0),
        }))
        .filter((ligne) => ligne.quantite > 0);
      // Matériel entièrement transféré : l'arrivée n'a plus lieu d'être.
      if (lignes.length === 0) continue;
      if (lignes.length === arrivee.lignes.length) {
        resultat.push(arrivee);
        continue;
      }
      const totalLignes = lignes.reduce(
        (somme, ligne) => somme + (Number(ligne.montant) || 0),
        0
      );
      resultat.push({
        ...arrivee,
        lignes,
        quantite: lignes.reduce(
          (somme, ligne) => somme + (Number(ligne.quantite) || 0),
          0
        ),
        ...(arrivee.total != null ? { total: totalLignes } : {}),
      });
      continue;
    }

    const quantite = consommer(arrivee.materiel, Number(arrivee.quantite) || 0);
    if (quantite <= 0) continue;
    resultat.push(
      quantite === arrivee.quantite ? arrivee : { ...arrivee, quantite }
    );
  }
  return resultat;
}

/**
 * Arrivées issues des TRANSFERTS validés dont la direction destinataire est
 * celle de l'utilisateur (le matériel quitte une autre direction et arrive).
 */
export function arriveesParTransfert(
  transferts: TransfertRecord[],
  { department, directions = [] }: ContexteArrivees
): EntreeRecord[] {
  const libelles = libellesDirectionUtilisateur(department, directions);
  if (libelles.length === 0) return [];

  return (transferts || [])
    .filter(
      (t) =>
        getStatutTransfertAffiche(t) === "Validée" &&
        libelleDeDirection(directionDestinataireDe(t), libelles)
    )
    .map(arriveeDepuisTransfert);
}

/**
 * Arrivée (ligne de la table Réceptions) construite depuis un TRANSFERT validé.
 * Les trois validations du transfert alimentent les trois cases de signature de
 * l'Ordre d'entrée : Dépositaire, Magasinier (responsable du transfert),
 * Chef logistique.
 */
export function arriveeDepuisTransfert(t: TransfertRecord): EntreeRecord {
  const v = t.validations || {};
  const quantite = Number(t.quantite) || 0;
  const valeurUnitaire = Number(t.valeurUnitaire) || 0;
  const montant = Math.round(quantite * valeurUnitaire * 100) / 100;
  return {
    id: `trf-entree-${t.id}`,
    reference: t.reference,
    dateEntree: v.logistique?.date || v.depositaire?.date || t.date,
    materiel: t.materiel,
    categorie: "Transfert",
    quantite,
    fournisseur: "Transfert entrant",
    numeroFacture: "",
    direction: directionDestinataireDe(t),
    service: t.serviceDestinataire || "",
    statut: "Validée" as const,
    responsable: t.createur,
    // Créateur du transfert : colonne « Demandeur » du mini-journal.
    demandeur: t.createur,
    documents: [],
    // Nomenclature et montant du matériel transféré, lus sur le transfert
    // (valeurs reliées à la fiche matériel en base) : le mini-journal affiche
    // ainsi les mêmes colonnes que pour une entrée de stock.
    total: montant,
    lignes:
      quantite > 0
        ? [
            {
              numeroOrdre: 1,
              reference:
                t.materielReference && t.materielReference !== "—"
                  ? t.materielReference
                  : undefined,
              designation: t.materiel,
              espece: "Transfert",
              unite: "unité",
              quantite,
              prixUnitaire: valeurUnitaire,
              montant,
              nomenclature: t.nomenclature || "",
              pieceJustificative: t.reference,
              observation: t.observation || "",
            },
          ]
        : [],
    origine: { type: "transfert", id: String(t.id) },
    signatures: {
      depositaire: v.depositaire?.date,
      chefService1: v.responsableTransfert?.date,
      chefService2: v.logistique?.date,
    },
    signataires: {
      depositaire: v.depositaire?.signataire,
      chefService1: v.responsableTransfert?.signataire,
      chefService2: v.logistique?.signataire,
    },
    affectations: {
      depositaire: v.depositaire?.signataire,
      chefService1: v.responsableTransfert?.signataire,
      chefService2: v.logistique?.signataire,
    },
    admin: {
      numeroChapitre: "",
      libelleChapitre: "",
      subdivisionChapitre: "",
      numeroOrdreJournal: "",
      budgetGeneral: "",
      soa: "",
      typeOperation: "",
      adresseFournisseur: t.direction,
      dateFacture: "",
      bonLivraison: t.reference,
      dateBonLivraison: t.date,
      referenceMarche: "",
      pieceJustificative: t.reference,
      declarationNom: t.createur,
      declarationFonction: "Responsable du transfert",
      declarationDate: t.date,
      motifEntree: `Transfert depuis ${t.direction}`,
      observations: t.observation || t.motif || "",
    },
  };
}

/**
 * Arrivées issues des DEMANDES validées de la direction : sortie autorisée,
 * matériel préparé puis remis (3/3 signatures), rattachée à la demande.
 */
export function arriveesParDemande(
  sorties: SortieRecord[],
  { department, directions = [] }: ContexteArrivees
): EntreeRecord[] {
  const libelles = libellesDirectionUtilisateur(department, directions);
  if (libelles.length === 0) return [];

  return (sorties || [])
    .filter(
      (sortie) =>
        !!sortie.demandeReference &&
        libelleDeDirection(sortie.direction, libelles) &&
        demandeValidee(sortie)
    )
    .map(arriveeDepuisSortie);
}

/**
 * Arrivée (ligne de la table Réceptions) construite depuis l'ORDRE DE SORTIE
 * d'une demande validée. Les signatures Dépositaire / Magasinier / Chef
 * logistique de la sortie sont reportées à l'identique, ainsi que le demandeur
 * et la pièce justificative : le PDF « Ordre d'entrée » est donc conforme au
 * bon de sortie réellement validé par la direction.
 */
export function arriveeDepuisSortie(sortie: SortieRecord): EntreeRecord {
  const lignes = sortie.lignes || [];
  return {
    id: `demande-arrivee-${sortie.id}`,
    reference: sortie.demandeReference || sortie.reference,
    dateEntree:
      sortie.dateSignatureLogistique || sortie.dateSortie || sortie.dateRemise || "",
    materiel: sortie.materiel,
    categorie: sortie.categorie,
    quantite: quantiteSortie(sortie),
    fournisseur: "Demande validée — à réceptionner",
    numeroFacture: "",
    direction: sortie.direction,
    service: sortie.serviceDemandeur,
    statut: "Validée" as const,
    responsable: sortie.demandeur || sortie.beneficiaire,
    // Demandeur de la demande d'origine : colonne « Demandeur » du mini-journal.
    demandeur: sortie.demandeur || sortie.beneficiaire,
    // Détenteur réel du matériel : remise enregistrée, sinon détenteur déclaré
    // sur la demande d'origine, sinon le demandeur lui-même.
    detenteur:
      sortie.detenteurNom ||
      (sortie.lignes || []).find((l) => l.detenteur)?.detenteur ||
      sortie.demandeur ||
      sortie.beneficiaire,
    documents: [],
    origine: { type: "sortie", id: String(sortie.id) },
    signatures: {
      depositaire: sortie.dateSignatureDepositaire,
      chefService1: sortie.dateSignatureMagasinier,
      chefService2: sortie.dateSignatureLogistique,
    },
    signataires: {
      depositaire: sortie.signataireDepositaire,
      chefService1: sortie.signataireMagasinier,
      chefService2: sortie.signataireLogistique,
    },
    affectations: {
      depositaire: sortie.signataireDepositaire,
      chefService1: sortie.signataireMagasinier,
      chefService2: sortie.signataireLogistique,
    },
    admin: {
      numeroChapitre: "",
      libelleChapitre: "",
      subdivisionChapitre: "",
      numeroOrdreJournal: "",
      budgetGeneral: "",
      soa: "",
      typeOperation: "",
      adresseFournisseur: "",
      dateFacture: "",
      bonLivraison: sortie.reference,
      dateBonLivraison: sortie.dateSortie,
      referenceMarche: "",
      pieceJustificative: sortie.reference,
      declarationNom: sortie.demandeur || sortie.beneficiaire,
      declarationFonction: "Demandeur",
      declarationDate: sortie.dateRemise || sortie.dateSortie,
      motifEntree: `Demande ${sortie.demandeReference || sortie.reference} — matériel remis`,
      observations: sortie.justificatif || "",
    },
    total: lignes.reduce(
      (sum, ligne) => sum + (Number(ligne.montant) || 0),
      0
    ),
    lignes: lignes.map((ligne, index) => ({
      numeroOrdre: index + 1,
      documentId: ligne.documentId,
      designation: ligne.designation,
      espece: sortie.categorie,
      unite: "unité",
      quantite: ligne.quantite,
      prixUnitaire: ligne.valeurUnitaire || 0,
      montant: ligne.montant || 0,
      nomenclature: ligne.materiel?.nomenclature || "",
      pieceJustificative: sortie.reference,
      observation: ligne.observations || "",
    })),
  };
}

/**
 * Relit en base la source d'une arrivée reconstituée (sortie de demande ou
 * transfert) et reconstruit la ligne avec les données du serveur : le PDF
 * « Ordre d'entrée » et les signatures ne dépendent jamais de l'état local.
 * Une entrée de la table `entrees` est renvoyée telle quelle (son chargement
 * par identifiant est déjà géré par les appelants).
 */
export async function rafraichirArrivee(
  record: EntreeRecord
): Promise<EntreeRecord> {
  const origine = record.origine;
  if (!origine) return record;

  if (origine.type === "sortie") {
    const sortie = await fetchSortieParDocumentId(origine.id);
    return sortie ? arriveeDepuisSortie(sortie) : record;
  }

  const transferts = await fetchTransferts();
  const transfert = (transferts || []).find(
    (t) => String(t.id) === String(origine.id)
  );
  return transfert ? arriveeDepuisTransfert(transfert) : record;
}

/**
 * Toutes les arrivées de la direction, dans l'ordre d'affichage :
 * entrées de la base, transferts entrants puis demandes validées.
 */
export function arriveesDirection(
  entrees: EntreeRecord[],
  transferts: TransfertRecord[],
  sorties: SortieRecord[],
  contexte: ContexteArrivees
): EntreeRecord[] {
  return retirerMateriauxTransferes(
    [
      ...(entrees || []),
      ...arriveesParTransfert(transferts, contexte),
      ...arriveesParDemande(sorties, contexte),
    ],
    transferts,
    contexte
  );
}

/** Libellé de direction du compte, pour les messages d'interface. */
export function directionDuCompte(department?: string): string {
  return splitDepartement(department || "").direction;
}
