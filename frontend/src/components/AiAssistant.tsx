import { useEffect, useRef, useState, type KeyboardEvent } from "react"
import {
  BookOpen,
  ChevronLeft,
  History,
  Loader2,
  MessageCircle,
  Plus,
  RotateCcw,
  Send,
  Sparkles,
  Trash2,
  X,
} from "lucide-react"
import {
  AssistantConversationResume,
  AssistantMessage,
  AssistantSuggestion,
  EVENEMENT_OUVRIR_ASSISTANT,
  envoyerMessageAssistant,
  fetchConversationAssistant,
  fetchConversationsAssistant,
  fetchSuggestionsAssistant,
  supprimerConversationAssistant,
} from "../lib/assistant"
import { GuideActions } from "./GuideActions"
import { EVENEMENT_REVOIR_VISITE } from "../lib/aide"

/**
 * Pop-up de l'assistant IA, ouvert depuis le bouton « Assistant » de la barre
 * supérieure. L'historique est persistant : chaque conversation appartient à
 * l'utilisateur connecté et est rechargée depuis le serveur. Les suggestions
 * de guidage sont filtrées par rôle et lues en base via l'API.
 */
interface AiAssistantProps {
  /** Identité affichée dans l'en-tête (le contexte réel est recalculé côté serveur). */
  user?: { name: string; role: string }
}

const LIBELLES_ROLE: Record<string, string> = {
  demandeur: "Demandeur",
  depositaire: "Dépositaire",
  magasinier: "Magasinier",
  logistique: "Chef logistique",
  comptable: "Comptable",
  admin: "Administrateur",
  staff: "Personnel",
}

export function AiAssistant({ user }: AiAssistantProps) {
  const [ouvert, setOuvert] = useState(false)
  const [conversations, setConversations] = useState<AssistantConversationResume[]>([])
  const [conversationId, setConversationId] = useState<string | undefined>(undefined)
  const [messages, setMessages] = useState<AssistantMessage[]>([])
  const [saisie, setSaisie] = useState("")
  const [chargement, setChargement] = useState(false)
  const [erreur, setErreur] = useState<string | null>(null)
  const [historiqueOuvert, setHistoriqueOuvert] = useState(false)
  const [guideOuvert, setGuideOuvert] = useState(false)
  const [initialise, setInitialise] = useState(false)
  const [suggestions, setSuggestions] = useState<AssistantSuggestion[]>([])
  const [modeLocal, setModeLocal] = useState(false)
  const listeRef = useRef<HTMLDivElement>(null)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Ouverture depuis le bouton de la barre supérieure.
  useEffect(() => {
    const ouvrir = () => setOuvert(true)
    window.addEventListener(EVENEMENT_OUVRIR_ASSISTANT, ouvrir)
    return () => window.removeEventListener(EVENEMENT_OUVRIR_ASSISTANT, ouvrir)
  }, [])

  // Fermeture au clavier.
  useEffect(() => {
    if (!ouvert) return
    const surEchap = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") setOuvert(false)
    }
    document.addEventListener("keydown", surEchap)
    return () => document.removeEventListener("keydown", surEchap)
  }, [ouvert])

  // Suggestions de guidage propres au rôle, chargées depuis la base.
  useEffect(() => {
    if (!ouvert) return
    let actif = true
    fetchSuggestionsAssistant().then((liste) => {
      if (actif) setSuggestions(liste)
    })
    return () => {
      actif = false
    }
  }, [ouvert])

  // Défilement automatique vers le dernier message.
  useEffect(() => {
    if (listeRef.current) {
      listeRef.current.scrollTop = listeRef.current.scrollHeight
    }
  }, [messages, chargement])

  // À la première ouverture : charge les conversations et reprend la plus
  // récente pour retrouver l'historique après un rafraîchissement.
  useEffect(() => {
    if (!ouvert || initialise) return
    setInitialise(true)
    ;(async () => {
      const liste = await fetchConversationsAssistant()
      setConversations(liste)
      if (liste.length > 0) {
        await ouvrirConversation(liste[0].documentId)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ouvert, initialise])

  useEffect(() => {
    if (ouvert) {
      // Laisse le temps au panneau d'apparaître avant de focaliser.
      const t = setTimeout(() => textareaRef.current?.focus(), 50)
      return () => clearTimeout(t)
    }
  }, [ouvert])

  async function ouvrirConversation(documentId: string) {
    const conversation = await fetchConversationAssistant(documentId)
    if (!conversation) return
    setConversationId(conversation.documentId)
    setMessages(conversation.messages)
    setErreur(null)
    setHistoriqueOuvert(false)
  }

  function nouvelleConversation() {
    setConversationId(undefined)
    setMessages([])
    setSaisie("")
    setErreur(null)
    setHistoriqueOuvert(false)
    textareaRef.current?.focus()
  }

  /**
   * Depuis l'Assistant : ferme le panneau puis relance la visite guidée.
   * L'événement est écouté par <VisiteGuidee />, monté dans le layout : il
   * vide l'historique côté serveur (POST /api/aide/reinitialiser) et
   * redémarre sur tous les boutons du rôle.
   */
  function revoirVisite() {
    setGuideOuvert(false)
    setOuvert(false)
    window.setTimeout(() => {
      window.dispatchEvent(new Event(EVENEMENT_REVOIR_VISITE))
    }, 80)
  }

  async function envoyer() {
    const texte = saisie.trim()
    if (!texte || chargement) return

    setErreur(null)
    setSaisie("")
    setMessages((precedent) => [
      ...precedent,
      { role: "user", content: texte },
    ])
    setChargement(true)

    try {
      const {
        conversationId: id,
        reply,
        mode,
      } = await envoyerMessageAssistant(texte, conversationId)
      if (id) setConversationId(id)
      setModeLocal(mode === "local")
      setMessages((precedent) => [
        ...precedent,
        { role: "assistant", content: reply },
      ])
      const liste = await fetchConversationsAssistant()
      setConversations(liste)
    } catch (e) {
      const message =
        e instanceof Error ? e.message : "L'assistant est indisponible."
      setErreur(message)
      setMessages((precedent) => [
        ...precedent,
        {
          role: "assistant",
          content:
            "Je n'ai pas pu répondre. Vérifiez la configuration de l'assistant puis réessayez.",
          erreur: true,
        },
      ])
    } finally {
      setChargement(false)
    }
  }

  async function supprimerConversation(documentId: string) {
    const ok = await supprimerConversationAssistant(documentId)
    if (!ok) return
    setConversations((liste) => liste.filter((c) => c.documentId !== documentId))
    if (conversationId === documentId) nouvelleConversation()
  }

  function surTouche(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault()
      envoyer()
    }
  }

  // Repli local si l'API des suggestions est momentanément indisponible.
  const suggestionsAffichees: AssistantSuggestion[] =
    suggestions.length > 0
      ? suggestions
      : [
          {
            libelle: "Comment créer une demande de matériel ?",
            prompt:
              "Comment créer une demande de matériel, étape par étape ?",
          },
          {
            libelle: "Quelles sont les étapes d'une sortie ?",
            prompt:
              "Quelles sont les étapes d'une sortie de matériel et qui signe ?",
          },
        ]

  return (
    <>
      {ouvert && (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Assistant IA ComptaMatière"
          onClick={() => setOuvert(false)}
        >
          <div
            className="flex h-[620px] max-h-[calc(100vh-2rem)] w-[460px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
          {/* En-tête */}
          <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-3 py-2.5">
            {historiqueOuvert ? (
              <button
                onClick={() => setHistoriqueOuvert(false)}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
                title="Retour à la conversation"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            ) : (
              <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Sparkles className="h-4 w-4" />
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold">
                {historiqueOuvert ? "Historique" : "Assistant IA"}
              </div>
              <div className="truncate text-[11px] text-muted-foreground">
                {historiqueOuvert
                  ? "Vos conversations"
                  : user
                    ? `${user.name} · ${LIBELLES_ROLE[user.role] || user.role}`
                    : "Guide de ComptaMatière"}
              </div>
            </div>
            {!historiqueOuvert && (
              <>
                <button
                  onClick={revoirVisite}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
                  title="Revoir la visite guidée"
                  aria-label="Revoir la visite guidée"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setGuideOuvert(true)}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
                  title="Guide des actions"
                >
                  <BookOpen className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setHistoriqueOuvert(true)}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
                  title="Historique des conversations"
                >
                  <History className="h-4 w-4" />
                </button>
                <button
                  onClick={nouvelleConversation}
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
                  title="Nouvelle conversation"
                >
                  <Plus className="h-4 w-4" />
                </button>
              </>
            )}
            <button
              onClick={() => setOuvert(false)}
              className="rounded-md p-1.5 text-muted-foreground hover:bg-muted"
              title="Fermer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {modeLocal && !historiqueOuvert && (
            <div className="border-b border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] leading-4 text-amber-700 dark:text-amber-300">
              Mode guide local : réponses construites depuis la base.
              Ajoutez ANTHROPIC_API_KEY dans backend/.env pour activer l’IA.
            </div>
          )}

          {historiqueOuvert ? (
            /* Liste des conversations */
            <div className="flex-1 overflow-y-auto p-2">
              <button
                onClick={nouvelleConversation}
                className="mb-2 flex w-full items-center gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-sm text-muted-foreground hover:bg-muted/50"
              >
                <Plus className="h-4 w-4" />
                Nouvelle conversation
              </button>
              {conversations.length === 0 ? (
                <div className="px-3 py-6 text-center text-xs text-muted-foreground">
                  Aucune conversation enregistrée.
                </div>
              ) : (
                conversations.map((c) => (
                  <div
                    key={c.documentId}
                    className={`group mb-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm hover:bg-muted/60 ${
                      c.documentId === conversationId ? "bg-muted/60" : ""
                    }`}
                  >
                    <button
                      onClick={() => ouvrirConversation(c.documentId)}
                      className="min-w-0 flex-1 truncate text-left"
                      title={c.title}
                    >
                      {c.title}
                    </button>
                    <button
                      onClick={() => supprimerConversation(c.documentId)}
                      className="shrink-0 rounded p-1 text-muted-foreground opacity-0 hover:bg-destructive/10 hover:text-destructive group-hover:opacity-100"
                      title="Supprimer la conversation"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          ) : (
            <>
              {/* Messages */}
              <div ref={listeRef} className="flex-1 space-y-3 overflow-y-auto p-3">
                {messages.length === 0 && !chargement && (
                  <div className="mt-6 text-center">
                    <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <MessageCircle className="h-6 w-6" />
                    </div>
                    <div className="text-sm font-medium">
                      Guide IA ComptaMatière
                    </div>
                    <div className="mt-1 px-4 text-xs leading-5 text-muted-foreground">
                      Je connais votre rôle et vos dernières actions. Posez une
                      question sur les demandes, entrées, sorties, transferts,
                      rapports ou la gestion des comptes.
                    </div>
                    <div className="mt-4 flex flex-col gap-1.5 px-4">
                      {suggestionsAffichees.map((suggestion) => (
                        <button
                          key={suggestion.libelle}
                          onClick={() => setSaisie(suggestion.prompt)}
                          className="rounded-lg border border-border px-3 py-1.5 text-left text-xs text-muted-foreground hover:bg-muted/50"
                        >
                          {suggestion.libelle}
                        </button>
                      ))}
                      <button
                        onClick={() => setGuideOuvert(true)}
                        className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-primary/10 px-3 py-1.5 text-xs font-medium text-primary hover:bg-primary/15"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Voir le guide des actions
                      </button>
                    </div>
                  </div>
                )}

                {messages.map((m, index) => (
                  <div
                    key={`${m.id ?? "local"}-${index}`}
                    className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}
                  >
                    <div
                      className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-5 ${
                        m.role === "user"
                          ? "rounded-br-sm bg-primary text-primary-foreground"
                          : m.erreur
                            ? "rounded-bl-sm border border-destructive/30 bg-destructive/10 text-destructive"
                            : "rounded-bl-sm bg-muted text-foreground"
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                ))}

                {chargement && (
                  <div className="flex justify-start">
                    <div className="flex items-center gap-2 rounded-2xl rounded-bl-sm bg-muted px-3 py-2 text-sm text-muted-foreground">
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      L'assistant rédige…
                    </div>
                  </div>
                )}
              </div>

              {erreur && (
                <div className="border-t border-destructive/20 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                  {erreur}
                </div>
              )}

              {/* Saisie */}
              <div className="border-t border-border p-2.5">
                <div className="flex items-end gap-2">
                  <textarea
                    ref={textareaRef}
                    value={saisie}
                    onChange={(e) => setSaisie(e.target.value)}
                    onKeyDown={surTouche}
                    rows={1}
                    placeholder="Posez votre question…"
                    className="max-h-28 min-h-[38px] flex-1 resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-primary/30"
                  />
                  <button
                    onClick={envoyer}
                    disabled={!saisie.trim() || chargement}
                    className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground transition-opacity disabled:opacity-40"
                    title="Envoyer"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-1.5 text-center text-[10px] text-muted-foreground">
                  Entrée pour envoyer · Maj+Entrée pour un saut de ligne
                </div>
              </div>
            </>
          )}
          </div>
        </div>
      )}

      {guideOuvert && (
        <GuideActions
          onClose={() => setGuideOuvert(false)}
          onRevoirVisite={revoirVisite}
        />
      )}
    </>
  )
}
