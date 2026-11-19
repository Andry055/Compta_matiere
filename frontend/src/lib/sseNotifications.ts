/**
 * Client SSE (Server-Sent Events) pour les notifications push en temps réel.
 *
 * Le backend expose `GET /api/notifications/stream` (authentifié via JWT
 * passé en paramètre de requête, car EventSource ne supporte pas les
 * en-têtes personnalisés). Ce module ouvre le flux, écoute les événements
 * et les redistribue aux abonnés via `onSSEEvent`.
 *
 * Reconnexion automatique avec un délai progressif en cas de coupure.
 */

import { API_URL } from "./api";

export interface SseEvent {
  type: string;
  data: any;
}

let eventSource: EventSource | null = null;
let reconnectTimeout: ReturnType<typeof setTimeout> | null = null;
let listeners: Array<(event: SseEvent) => void> = [];
let isConnecting = false;
let currentJwt: string | null = null;
let currentUserId: number | null = null;
let connectedUserId: number | null = null; // Track the user ID we're actually connected for
let reconnectAttempts = 0;
const INITIAL_RECONNECT_DELAY_MS = 1000;
const MAX_RECONNECT_DELAY_MS = 30000;

/**
 * Le backend peut être arrêté (redémarrage de Strapi, coupure réseau). Dans ce
 * cas :
 * - on n'ouvre aucun EventSource tant que le navigateur se sait hors ligne
 *   (sinon on génère une rafale de ERR_CONNECTION_REFUSED sans espoir) ;
 * - on reprend immédiatement dès le retour du réseau ou le réaffichage de
 *   l'onglet, au lieu d'attendre la fin du délai progressif (jusqu'à 30 s).
 */
let veilleReseauInstallee = false;

function navigateurHorsLigne(): boolean {
  return typeof navigator !== "undefined" && navigator.onLine === false;
}

function reconnecterImmediatement(): void {
  if (currentUserId === null || !currentJwt) return;
  if (eventSource?.readyState === EventSource.OPEN) return;
  if (reconnectTimeout) {
    clearTimeout(reconnectTimeout);
    reconnectTimeout = null;
  }
  reconnectAttempts = 0;
  connectSSE(currentUserId, currentJwt);
}

function surVisibilite(): void {
  if (typeof document === "undefined") return;
  if (document.visibilityState === "visible") reconnecterImmediatement();
}

function installerVeilleReseau(): void {
  if (veilleReseauInstallee || typeof window === "undefined") return;
  veilleReseauInstallee = true;
  window.addEventListener("online", reconnecterImmediatement);
  document.addEventListener("visibilitychange", surVisibilite);
}

function retirerVeilleReseau(): void {
  if (!veilleReseauInstallee || typeof window === "undefined") return;
  veilleReseauInstallee = false;
  window.removeEventListener("online", reconnecterImmediatement);
  document.removeEventListener("visibilitychange", surVisibilite);
}

/**
 * Ouvre (ou rouvre) la connexion SSE pour l'utilisateur donné.
 * Appelée à la connexion d'un Demandeur.
 */
export function connectSSE(userId: number, jwt: string): void {
  console.log('[SSE] connectSSE appelé pour userId:', userId, '| état:', {
    connectedUserId,
    eventSourceReady: eventSource?.readyState,
    isConnecting,
    currentUserId
  });

  if (connectedUserId === userId && eventSource?.readyState === EventSource.OPEN) {
    console.log('[SSE] Déjà connecté pour cet utilisateur, ignoré');
    return;
  }

  if (isConnecting && currentUserId === userId) {
    console.log('[SSE] Connexion en cours pour cet utilisateur, ignoré');
    return;
  }

  if (connectedUserId !== null && connectedUserId !== userId) {
    console.log('[SSE] Changement d\'utilisateur, déconnexion de l\'ancien:', connectedUserId);
    disconnectSSE();
  }

  isConnecting = true;
  currentJwt = jwt;
  currentUserId = userId;
  installerVeilleReseau();

  if (navigateurHorsLigne()) {
    // Navigation hors ligne : ne pas tenter la connexion, la veille réseau
    // relancera automatiquement dès le retour de la connexion.
    console.log("[SSE] Navigateur hors ligne, connexion différée");
    isConnecting = false;
    connectedUserId = null;
    return;
  }

  // Un seul flux à la fois : toute connexion précédente encore en attente
  // d'ouverture est fermée. Sans cela, un remontage (React StrictMode,
  // navigation) laissait un flux orphelin ouvert côté serveur — plusieurs
  // GET /api/sse/stream pour le même utilisateur.
  if (eventSource) {
    eventSource.close();
    eventSource = null;
  }

  const url = new URL(`${API_URL}/api/sse/stream`);
  url.searchParams.set('jwt', jwt);

  const es = new EventSource(url.toString());

  const traiterEvenement = (event: MessageEvent) => {
    const type = event.type || 'message';
    try {
      const data = JSON.parse(event.data);
      listeners.forEach((cb) => cb({ type, data }));
    } catch {
      listeners.forEach((cb) => cb({ type, data: event.data }));
    }
  };

  es.onopen = () => {
    if (eventSource !== es) return;
    isConnecting = false;
    reconnectAttempts = 0;
    connectedUserId = userId;
    console.log('[SSE] ✅ Connecté avec succès (utilisateur #' + userId + ')');
  };

  es.onmessage = traiterEvenement;

  const eventTypes = [
    'nouvelle_demande',
    'demande_aboutie',
    'ordre_pret_distribution',
    'ordre_sortie_autorise',
    'preparation_terminee',
    'preparation_rejetee',
    'ordre_a_autoriser',
    'transfert_valide',
  ];

  for (const type of eventTypes) {
    es.addEventListener(type, traiterEvenement as EventListener);
  }

  es.onerror = () => {
    if (eventSource !== es) return;
    es.close();
    eventSource = null;
    isConnecting = false;

    if (navigateurHorsLigne()) {
      // La veille réseau relancera la connexion : inutile de programmer un
      // essai qui échouerait immédiatement.
      return;
    }

    reconnectAttempts += 1;
    const delay = Math.min(
      INITIAL_RECONNECT_DELAY_MS * 2 ** (reconnectAttempts - 1),
      MAX_RECONNECT_DELAY_MS
    );

    if (currentUserId === userId && currentJwt === jwt) {
      reconnectTimeout = setTimeout(() => {
        reconnectTimeout = null;
        if (currentUserId === userId && currentJwt === jwt) {
          connectSSE(userId, jwt);
        }
      }, delay);
    }
  };

  eventSource = es;
}

/**
 * Ferme la connexion SSE et annule toute reconnexion en attente.
 * Appelée à la déconnexion ou au changement d'utilisateur.
 */
export function disconnectSSE(): void {
  console.log('[SSE] disconnectSSE appelé, état actuel:', {
    hasEventSource: !!eventSource,
    readyState: eventSource?.readyState,
    isConnecting,
    currentUserId,
    connectedUserId,
    listenersCount: listeners.length
  });

  if (reconnectTimeout) {
    clearTimeout(reconnectTimeout);
    reconnectTimeout = null;
  }
  if (eventSource) {
    console.log('[SSE] Fermeture de la connexion EventSource')
    eventSource.close();
    eventSource = null;
  }
  retirerVeilleReseau();
  isConnecting = false;
  reconnectAttempts = 0;
  currentJwt = null;
  currentUserId = null;
  connectedUserId = null;
  // Les abonnés (onSSEEvent) sont conservés : ils appartiennent aux
  // composants, qui se désabonnent eux-mêmes. Les effacer ici faisait perdre
  // silencieusement les notifications après une déconnexion/reconnexion.

  console.log('[SSE] Déconnexion terminée, état nettoyé')
}

/**
 * S'abonne aux événements SSE. Retourne une fonction de désabonnement.
 */
export function onSSEEvent(callback: (event: SseEvent) => void): () => void {
  listeners.push(callback);
  return () => {
    listeners = listeners.filter((cb) => cb !== callback);
  };
}

/**
 * Indique si une connexion SSE est actuellement ouverte.
 */
export function isSSEConnected(): boolean {
  return eventSource?.readyState === EventSource.OPEN;
}
