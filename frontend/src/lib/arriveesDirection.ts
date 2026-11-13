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
  return {
    id: `trf-entree-${t.id}`,
    reference: t.reference,
    dateEntree: v.logistique?.date || v.depositaire?.date || t.date,
    materiel: t.materiel,
    categorie: "Transfert",
    quantite: t.quantite,
    fournisseur: "Transfert entrant",
    numeroFacture: "",
    direction: directionDestinataireDe(t),
    service: t.serviceDestinataire || "",
    statut: "Validée" as const,
    responsable: t.createur,
    documents: [],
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
  return [
    ...(entrees || []),
    ...arriveesParTransfert(transferts, contexte),
    ...arriveesParDemande(sorties, contexte),
  ];
}

/** Libellé de direction du compte, pour les messages d'interface. */
export function directionDuCompte(department?: string): string {
  return splitDepartement(department || "").direction;
}
