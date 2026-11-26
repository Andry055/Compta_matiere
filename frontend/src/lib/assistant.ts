import { api, getStrapiJwt } from "./api";

/**
 * Client de l'assistant IA (chatbot).
 *
 * Toutes les requêtes passent par l'instance axios de lib/api : le jeton
 * Strapi est ajouté automatiquement, et sans session la requête n'est pas
 * envoyée (ErreurSessionAbsente).
 */

export interface AssistantMessage {
  id?: number;
  role: "user" | "assistant";
  content: string;
  createdAt?: string;
  /** Message local en cours d'envoi (jamais renvoyé par le serveur). */
  enAttente?: boolean;
  /** Message local signalant une erreur d'envoi. */
  erreur?: boolean;
}

export interface AssistantConversationResume {
  documentId: string;
  title: string;
  updatedAt?: string;
}

/** Événement global émis par la barre supérieure pour ouvrir l'assistant. */
export const EVENEMENT_OUVRIR_ASSISTANT = "comptamatiere:ouvrir-assistant"

export interface AssistantConversation extends AssistantConversationResume {
  messages: AssistantMessage[];
}

/** Question de départ proposée dans le pop-up IA. */
export interface AssistantSuggestion {
  libelle: string
  prompt: string
  ordre?: number
}

/** Explication d'une action, affichée dans les pop-ups d'aide. */
export interface ActionAide {
  code: string;
  titre: string;
  module: string;
  description: string;
  etapes: string[];
  ordre?: number;
}

function messageErreur(e: unknown): string {
  const axiosErr = e as {
    response?: { data?: { error?: { message?: string } } };
    message?: string;
  };
  return (
    axiosErr?.response?.data?.error?.message ||
    (e instanceof Error ? e.message : "") ||
    "L'assistant est momentanément indisponible."
  );
}

/** Envoie un message ; `conversationId` absent crée une nouvelle conversation. */
export async function envoyerMessageAssistant(
  message: string,
  conversationId?: string
): Promise<{ conversationId: string; reply: string; mode?: "ia" | "local" }> {
  try {
    const { data } = await api.post(
      "/api/assistant/chat",
      { data: { message, conversationId } },
      { timeout: 60000 }
    );
    return {
      conversationId: data?.data?.conversationId,
      reply: data?.data?.reply || "",
      mode: data?.data?.mode === "local" ? "local" : "ia",
    };
  } catch (e) {
    throw new Error(messageErreur(e));
  }
}

// Cache module : la liste des explications dépend du RÔLE, donc du jeton.
// La clé est le JWT courant : après une déconnexion / connexion avec un autre
// compte, la liste est rechargée au lieu de réutiliser celle du profil
// précédent.
let aidesCache: { jwt: string | null; promesse: Promise<ActionAide[]> } | null = null;

export function fetchAidesActions(): Promise<ActionAide[]> {
  const jwt = getStrapiJwt();
  if (aidesCache && aidesCache.jwt === jwt) return aidesCache.promesse;

  const promesse = api
    .get("/api/assistant/aides", { timeout: 10000 })
    .then(({ data }) => (Array.isArray(data?.data) ? data.data : []))
    .catch(() => {
      // En cas d'échec, on autorise une nouvelle tentative plus tard.
      aidesCache = null;
      return [];
    });

  aidesCache = { jwt, promesse };
  return promesse;
}

let suggestionsCache: {
  jwt: string | null
  promesse: Promise<AssistantSuggestion[]>
} | null = null

/** Suggestions de guidage du rôle connecté (mise en cache par JWT). */
export function fetchSuggestionsAssistant(): Promise<AssistantSuggestion[]> {
  const jwt = getStrapiJwt()
  if (suggestionsCache && suggestionsCache.jwt === jwt) {
    return suggestionsCache.promesse
  }

  const promesse = api
    .get("/api/assistant/suggestions", { timeout: 10000 })
    .then(({ data }) => (Array.isArray(data?.data) ? data.data : []))
    .catch(() => {
      suggestionsCache = null
      return []
    })

  suggestionsCache = { jwt, promesse }
  return promesse
}

export async function fetchConversationsAssistant(): Promise<
  AssistantConversationResume[]
> {
  try {
    const { data } = await api.get("/api/assistant/conversations", {
      timeout: 10000,
    });
    return Array.isArray(data?.data) ? data.data : [];
  } catch {
    return [];
  }
}

export async function fetchConversationAssistant(
  documentId: string
): Promise<AssistantConversation | null> {
  try {
    const { data } = await api.get(
      `/api/assistant/conversations/${documentId}`,
      { timeout: 10000 }
    );
    const c = data?.data;
    if (!c) return null;
    return {
      documentId: c.documentId,
      title: c.title || "Conversation",
      messages: Array.isArray(c.messages) ? c.messages : [],
    };
  } catch {
    return null;
  }
}

export async function supprimerConversationAssistant(
  documentId: string
): Promise<boolean> {
  try {
    await api.delete(`/api/assistant/conversations/${documentId}`, {
      timeout: 10000,
    });
    return true;
  } catch {
    return false;
  }
}
