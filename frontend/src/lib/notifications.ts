// Notifications par rôle — persistées en localStorage, agrégées et lues depuis
// le panneau de notifications. Un rôle ne voit que SES notifications.
//
// Événements du flux de réception :
//   - enregistrement validé par le dépositaire → notifie le magasinier
//   - écart signalé par le magasinier          → notifie le dépositaire
//   - correction revalidée par le dépositaire  → notifie le magasinier
//   - réception confirmée par le magasinier    → notifie le dépositaire
//
// Ce module expose aussi les notifications de l'espace « Demandeur »,
// dérivées des vraies données de l'application (demandes, sorties, entrées)
// et consommées par la cloche du header (NotificationBell). Les accusés de
// lecture de ce second flux sont conservés séparément dans localStorage.

import { AppRole, ROLES_CONFIG } from "../types/roles";
import { User } from "../App";
import { getDemandesForUser, getAllDemandes } from "./demandes";
import {
  entreeRecords,
  sortieRecords,
  getStatutEntreeAffiche,
} from "./movements";

export type NotificationType =
  | "enregistrement"
  | "ecart"
  | "correction"
  | "reception_confirmee"
  | "demande"
  | "nouvelle_demande"
  | "sortie"
  | "entree"
  | "transfert"
  | "stock";

export interface AppNotification {
  id: string;
  type: NotificationType;
  date: string; // ISO
  // ── Flux par rôle (réception matériel) ──
  title?: string;
  body?: string;
  targetRole?: AppRole;
  read?: boolean;
  /** BL concerné, pour le contexte dans le panneau. */
  numeroBL?: string;
  // ── Flux dérivé des données (espace Demandeur / cloche) ──
  message?: string;
  /**
   * documentId de la DEMANDE concernée (événement `nouvelle_demande`).
   * Présent, le clic sur la notification ouvre directement cette demande.
   */
  demandeDocumentId?: string;
  /** Direction rattachée à la demande, affichée dans la cloche et le pop-up. */
  direction?: string;
  /**
   * documentId de la SORTIE concernée (événements `preparation_terminee`,
   * `preparation_rejetee`). Présent, le clic ouvre directement cet ordre de
   * sortie dans l'espace Distribution.
   */
  sortieDocumentId?: string;
  /**
   * Transfert concerné (documentId serveur ou référence). Présent, le clic
   * sur la notification ouvre DIRECTEMENT la fiche de ce transfert au lieu de
   * la seule liste « Transferts ».
   */
  transfertDocumentId?: string;
  transfertReference?: string;
}

/* ══════════════════════════════════════════════════════════════════════════
   1) Flux par rôle — utilisé par le module Arrivée Matériel (MaterialEntry)
   ══════════════════════════════════════════════════════════════════════════ */

const NOTIF_KEY = "appNotifications";

function readAll(): AppNotification[] {
  try {
    const raw = localStorage.getItem(NOTIF_KEY);
    return raw ? (JSON.parse(raw) as AppNotification[]) : [];
  } catch {
    return [];
  }
}

function writeAll(notifs: AppNotification[]): void {
  try {
    localStorage.setItem(NOTIF_KEY, JSON.stringify(notifs));
  } catch {
    // Quota indisponible : on ignore (le flux reste fonctionnel en mémoire).
  }
}

function generateId() {
  return `notif-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

/** Ajoute une notification ciblée pour un rôle. */
export function pushNotification(
  targetRole: AppRole,
  type: NotificationType,
  title: string,
  body: string,
  numeroBL?: string
): void {
  const notifs = readAll();
  notifs.unshift({
    id: generateId(),
    type,
    title,
    body,
    date: new Date().toISOString(),
    targetRole,
    read: false,
    numeroBL,
  });
  // Garde-fou : on conserve les 50 plus récentes.
  writeAll(notifs.slice(0, 50));
}

/**
 * Ajoute une notification push temps réel (SSE) pour le demandeur.
 * Écrite dans le même localStorage que les notifications par rôle, avec
 * `targetRole: 'demandeur'`, afin d'apparaître dans la cloche du header.
 *
 * `demandeDocumentId` identifie la demande concernée : le clic sur la
 * notification ouvre alors CETTE demande (et non la liste entière).
 */
export function pushRealtimeNotification(
  type: AppNotification["type"],
  message: string,
  date: string,
  id?: string,
  targetRole?: AppRole,
  demandeDocumentId?: string,
  sortieDocumentId?: string,
  direction?: string,
  transfert?: { documentId?: string; reference?: string }
): boolean {
  const notifs = readAll();
  const notificationId = id || `realtime-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  // Déduplication : une même notification (ex. outbox réconciliée) n'est pas
  // réinjectée deux fois à chaque recharge.
  if (notifs.some((n) => n.id === notificationId)) return false;
  notifs.unshift({
    id: notificationId,
    type,
    message,
    date,
    targetRole: targetRole ?? 'demandeur',
    read: false,
    demandeDocumentId,
    sortieDocumentId,
    direction,
    transfertDocumentId: transfert?.documentId,
    transfertReference: transfert?.reference,
  });
  // Garde-fou : on conserve les 50 plus récentes.
  writeAll(notifs.slice(0, 50));
  return true;
}

/** Notifications d'un rôle, triées du plus récent au plus ancien. */
export function getNotificationsForRole(role: AppRole): AppNotification[] {
  return readAll()
    .filter((n) => n.targetRole === role)
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** Nombre de notifications non lues d'un rôle (badge du header). */
export function countUnread(role: AppRole): number {
  return readAll().filter((n) => n.targetRole === role && !n.read).length;
}

/** Marque toutes les notifications d'un rôle comme lues. */
export function markAllRead(role: AppRole): void {
  const notifs = readAll().map((n) =>
    n.targetRole === role ? { ...n, read: true } : n
  );
  writeAll(notifs);
}

/** Réinitialise toutes les notifications (bouton « nouvelle réception »). */
export function clearNotifications(role?: AppRole): void {
  if (!role) {
    writeAll([]);
    return;
  }
  writeAll(readAll().filter((n) => n.targetRole !== role));
}

/** Libellé du rôle cible pour l'affichage. */
export function roleLabel(role: AppRole): string {
  return ROLES_CONFIG[role]?.label ?? role;
}

/* ══════════════════════════════════════════════════════════════════════════
   2) Flux dérivé des données — utilisé par la cloche du header
   ══════════════════════════════════════════════════════════════════════════ */

const READ_KEY = "comptamatiere.notifs.read";
const DISMISSED_KEY = "comptamatiere.notifs.dismissed";

function readIds(): string[] {
  try {
    const raw = localStorage.getItem(READ_KEY);
    const rows = raw ? JSON.parse(raw) : [];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

function writeIds(ids: string[]) {
  try {
    localStorage.setItem(READ_KEY, JSON.stringify(ids));
  } catch {
    /* ignore */
  }
}

function dismissedIds(): string[] {
  try {
    const raw = localStorage.getItem(DISMISSED_KEY);
    const rows = raw ? JSON.parse(raw) : [];
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

/** Masque une notification après son ouverture, y compris les actions serveur. */
export function dismissNotification(id: string): void {
  const ids = dismissedIds();
  if (ids.includes(id)) return;
  try {
    localStorage.setItem(DISMISSED_KEY, JSON.stringify([...ids, id].slice(-500)));
  } catch {
    /* ignore */
  }
}

/** Identifiants masqués dans la cloche. */
export function getDismissedNotificationIds(): string[] {
  return dismissedIds();
}

/** Liste des notifications du profil connecté.
 *  - demandeur : flux dérivé des données + notifications temps réel targetRole 'demandeur'.
 *  - magasinier / dépositaire : flux générique + notifications temps réel targetRole = leur rôle.
 */
export function getNotifications(user?: User): AppNotification[] {
  if (user?.role === "demandeur") {
    return getNotificationsDemandeur(user);
  }
  if (
    user?.role === "magasinier" ||
    user?.role === "depositaire" ||
    user?.role === "logistique" ||
    user?.role === "comptable"
  ) {
    return [
      ...getNotificationsGeneriques(),
      ...readAll().filter((n) => n.targetRole === user.role),
    ].sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0));
  }
  return getNotificationsGeneriques();
}

function getNotificationsDemandeur(user: User): AppNotification[] {
  const items: AppNotification[] = [];
  const demandes = getDemandesForUser(user);

  demandes.forEach((d) => {
    if (d.statut === "Validée") {
      items.push({
        id: `dem-validee-${d.reference}`,
        type: "demande",
        message: `Votre demande ${d.reference} a été validée.`,
        date: d.dateValidation || d.date,
        demandeDocumentId: d.documentId,
        direction: d.direction,
      });
    } else if (d.statut === "Refusée") {
      items.push({
        id: `dem-refusee-${d.reference}`,
        type: "demande",
        message: `Votre demande ${d.reference} a été refusée.`,
        date: d.dateValidation || d.date,
        demandeDocumentId: d.documentId,
        direction: d.direction,
      });
    } else if (d.statut === "En attente") {
      items.push({
        id: `dem-attente-${d.reference}`,
        type: "demande",
        message: `Votre demande ${d.reference} est en attente de validation.`,
        date: d.dateEnvoi || d.date,
        demandeDocumentId: d.documentId,
        direction: d.direction,
      });
    } else if (d.statut === "Brouillon") {
      items.push({
        id: `dem-brouillon-${d.reference}`,
        type: "demande",
        message: `Votre demande ${d.reference} nécessite une information complémentaire avant envoi.`,
        date: d.date,
        demandeDocumentId: d.documentId,
        direction: d.direction,
      });
    }

    if (d.statut === "Sortie effectuée" && d.sortieReference) {
      items.push({
        id: `sortie-${d.sortieReference}`,
        type: "sortie",
        message: `La sortie ${d.sortieReference} est prête.`,
        date: d.dateValidation || d.date,
        demandeDocumentId: d.documentId,
        direction: d.direction,
      });
    }
  });

  // Entrées rejetées / matériel disponible
  const entreeRejetee = entreeRecords.find(
    (e) => getStatutEntreeAffiche(e) === "Rejetée"
  );
  if (entreeRejetee) {
    items.push({
      id: `entree-${entreeRejetee.reference}`,
      type: "entree",
      message: `L'entrée ${entreeRejetee.reference} a été rejetée par le responsable.`,
      date: entreeRejetee.dateEntree,
    });
  }

  items.push({
    id: "stock-disponible",
    type: "stock",
    message: "Le matériel demandé est disponible en stock.",
    date: "2025-01-08",
  });

  // Notifications push temps réel (SSE) reçues pour ce demandeur.
  items.push(
    ...readAll().filter((n) => n.targetRole === 'demandeur')
  );

  return items.sort((a, b) => (a.date > b.date ? -1 : a.date < b.date ? 1 : 0));
}

function getNotificationsGeneriques(): AppNotification[] {
  const enAttente = getAllDemandes().filter(
    (d) => d.statut === "En attente"
  ).length;
  const dernieresEntrees = entreeRecords.slice(0, 1).length;
  return [
    {
      id: "gen-entrees",
      type: "entree",
      message: `${dernieresEntrees} entrée(s) récente(s) enregistrée(s) au journal.`,
      date: entreeRecords[0]?.dateEntree || "2025-01-08",
    },
    {
      id: "gen-demandes",
      type: "demande",
      message: `${enAttente} demande(s) en attente de traitement.`,
      date: "2025-01-08",
    },
    {
      id: "gen-sorties",
      type: "sortie",
      message: `${sortieRecords.filter((s) => s.statut === "Sortie effectuée").length} sortie(s) effectuée(s) ce mois.`,
      date: "2025-01-08",
    },
  ];
}

/** Notifications non lues */
export function getUnreadNotifications(user?: User): AppNotification[] {
  const read = readIds();
  return getNotifications(user).filter((n) => !read.includes(n.id));
}

/** Marque une notification comme lue */
export function markNotificationRead(id: string) {
  const read = readIds();
  if (!read.includes(id)) {
    writeIds([...read, id]);
  }
}

/** Marque toutes les notifications comme lues */
export function markAllNotificationsRead(user?: User) {
  const ids = getNotifications(user).map((n) => n.id);
  const read = readIds();
  writeIds(Array.from(new Set([...read, ...ids])));
}
