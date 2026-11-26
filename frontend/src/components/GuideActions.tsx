import { useEffect, useMemo, useState } from "react"
import { BookOpen, RotateCcw, Search, X } from "lucide-react"
import { ActionAide, fetchAidesActions } from "../lib/assistant"
import {
  BoutonAide,
  fetchAideCatalogue,
} from "../lib/aide"

interface GuideActionsProps {
  onClose: () => void
  /** Ferme le guide et relance la visite guidée interactive. */
  onRevoirVisite?: () => void
}

type Onglet = "actions" | "boutons"

type BoutonCatalogue = BoutonAide & { vu: boolean }

/**
 * Pop-up « Guide des actions » de l'Assistant.
 *
 * Deux onglets :
 *  - Actions : les explications métier, filtrées par rôle côté serveur ;
 *  - Tous les boutons : le catalogue complet du rôle (menu, en-tête, pages),
 *    avec l'état « déjà expliqué » lu dans aide_vue.
 *
 * Le bouton de pied de page relance la visite guidée interactive.
 */
export function GuideActions({ onClose, onRevoirVisite }: GuideActionsProps) {
  const [aides, setAides] = useState<ActionAide[]>([])
  const [chargementAides, setChargementAides] = useState(true)
  const [boutons, setBoutons] = useState<BoutonCatalogue[]>([])
  const [chargementBoutons, setChargementBoutons] = useState(true)
  const [onglet, setOnglet] = useState<Onglet>("actions")
  const [recherche, setRecherche] = useState("")
  const [ouvert, setOuvert] = useState<string | null>(null)

  useEffect(() => {
    let actif = true
    fetchAidesActions().then((liste) => {
      if (actif) {
        setAides(liste)
        setChargementAides(false)
      }
    })
    fetchAideCatalogue().then((liste) => {
      if (actif) {
        setBoutons(liste ?? [])
        setChargementBoutons(false)
      }
    })
    return () => {
      actif = false
    }
  }, [])

  useEffect(() => {
    const surEchap = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose()
    }
    document.addEventListener("keydown", surEchap)
    return () => document.removeEventListener("keydown", surEchap)
  }, [onClose])

  const terme = recherche.trim().toLowerCase()

  const actionsFiltrees = useMemo(() => {
    if (!terme) return aides
    return aides.filter((aide) =>
      [aide.titre, aide.module, aide.description, ...(aide.etapes || [])]
        .join(" ")
        .toLowerCase()
        .includes(terme)
    )
  }, [aides, terme])

  const boutonsFiltres = useMemo(() => {
    if (!terme) return boutons
    return boutons.filter((bouton) =>
      [
        bouton.label,
        bouton.titre,
        bouton.desc,
        bouton.what,
        bouton.need,
        bouton.who,
        bouton.section,
      ]
        .join(" ")
        .toLowerCase()
        .includes(terme)
    )
  }, [boutons, terme])

  function changerOnglet(nouvel: Onglet) {
    setOnglet(nouvel)
    setOuvert(null)
    setRecherche("")
  }

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Guide des actions et des boutons"
      onClick={onClose}
    >
      <div
        className="flex max-h-[85vh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-border bg-background shadow-2xl"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center gap-2 border-b border-border bg-muted/40 px-4 py-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/10 text-primary">
            <BookOpen className="h-5 w-5" />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold">Guide complet</div>
            <div className="text-[11px] text-muted-foreground">
              Actions et boutons adaptés à votre rôle
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-muted-foreground hover:bg-muted"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex border-b border-border" role="tablist" aria-label="Sections du guide">
          <button
            type="button"
            role="tab"
            aria-selected={onglet === "actions"}
            onClick={() => changerOnglet("actions")}
            className={`flex-1 px-3 py-2 text-xs font-medium transition-colors ${
              onglet === "actions"
                ? "border-b-2 border-primary text-primary"
                : "text-muted-foreground hover:bg-muted/40"
            }`}
          >
            Actions ({aides.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={onglet === "boutons"}
            onClick={() => changerOnglet("boutons")}
            className={`flex-1 px-3 py-2 text-xs font-medium transition-colors ${
              onglet === "boutons"
                ? "border-b-2 border-primary text-primary"
                : "text-muted-foreground hover:bg-muted/40"
            }`}
          >
            Tous les boutons ({boutons.length})
          </button>
        </div>

        <div className="border-b border-border p-3">
          <div className="relative">
            <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={recherche}
              onChange={(event) => setRecherche(event.target.value)}
              placeholder={
                onglet === "actions"
                  ? "Rechercher une action…"
                  : "Rechercher un bouton…"
              }
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-2">
          {onglet === "actions" ? (
            chargementAides ? (
              <div className="px-3 py-8 text-center text-xs text-muted-foreground">
                Chargement du guide…
              </div>
            ) : actionsFiltrees.length === 0 ? (
              <div className="px-3 py-8 text-center text-xs text-muted-foreground">
                Aucune action ne correspond à votre recherche.
              </div>
            ) : (
              actionsFiltrees.map((aide) => {
                const deplie = ouvert === aide.code
                return (
                  <div
                    key={aide.code}
                    className="mb-1 overflow-hidden rounded-lg border border-border"
                  >
                    <button
                      type="button"
                      onClick={() => setOuvert(deplie ? null : aide.code)}
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-muted/50"
                    >
                      <div className="min-w-0 flex-1">
                        {aide.module && (
                          <div className="text-[10px] font-medium uppercase tracking-wide text-primary">
                            {aide.module}
                          </div>
                        )}
                        <div className="truncate text-sm font-medium">
                          {aide.titre}
                        </div>
                      </div>
                      <span className="text-xs text-muted-foreground">
                        {deplie ? "−" : "+"}
                      </span>
                    </button>
                    {deplie && (
                      <div className="border-t border-border px-3 py-2.5">
                        {aide.description && (
                          <p className="text-xs leading-5 text-muted-foreground">
                            {aide.description}
                          </p>
                        )}
                        {aide.etapes.length > 0 && (
                          <ol className="mt-2 space-y-2">
                            {aide.etapes.map((etape, index) => (
                              <li
                                key={index}
                                className="flex gap-2 text-xs leading-5"
                              >
                                <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
                                  {index + 1}
                                </span>
                                <span>{etape}</span>
                              </li>
                            ))}
                          </ol>
                        )}
                      </div>
                    )}
                  </div>
                )
              })
            )
          ) : chargementBoutons ? (
            <div className="px-3 py-8 text-center text-xs text-muted-foreground">
              Chargement des boutons…
            </div>
          ) : boutonsFiltres.length === 0 ? (
            <div className="px-3 py-8 text-center text-xs text-muted-foreground">
              Aucun bouton ne correspond à votre recherche.
            </div>
          ) : (
            boutonsFiltres.map((bouton) => {
              const deplie = ouvert === bouton.id
              return (
                <div
                  key={bouton.id}
                  className="mb-1 overflow-hidden rounded-lg border border-border"
                >
                  <button
                    type="button"
                    onClick={() => setOuvert(deplie ? null : bouton.id)}
                    className="flex w-full items-center gap-2 px-3 py-2.5 text-left hover:bg-muted/50"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-sm font-medium">
                          {bouton.titre}
                        </span>
                        <span
                          className={`shrink-0 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${
                            bouton.vu
                              ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400"
                              : "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                          }`}
                        >
                          {bouton.vu ? "Expliqué" : "À revoir"}
                        </span>
                      </div>
                      <div className="mt-0.5 text-[10px] uppercase tracking-wide text-muted-foreground">
                        {bouton.emplacement === "entete"
                          ? "Barre supérieure"
                          : bouton.emplacement === "menu"
                            ? "Menu"
                            : "Page"}
                        {bouton.section && bouton.section !== "global"
                          ? ` · ${bouton.section}`
                          : ""}
                      </div>
                    </div>
                    <span className="text-xs text-muted-foreground">
                      {deplie ? "−" : "+"}
                    </span>
                  </button>
                  {deplie && (
                    <div className="space-y-2 border-t border-border px-3 py-2.5">
                      <p className="text-xs leading-5 text-muted-foreground">
                        {bouton.desc}
                      </p>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                          Ce qui se passe
                        </div>
                        <p className="text-xs leading-5 text-muted-foreground">
                          {bouton.what}
                        </p>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                          À prévoir
                        </div>
                        <p className="text-xs leading-5 text-muted-foreground">
                          {bouton.need}
                        </p>
                      </div>
                      <div>
                        <div className="text-[10px] font-semibold uppercase tracking-wide text-primary">
                          Qui peut l'utiliser
                        </div>
                        <p className="text-xs leading-5 text-muted-foreground">
                          {bouton.who}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              )
            })
          )}
        </div>

        {onRevoirVisite && (
          <div className="border-t border-border p-3">
            <button
              type="button"
              onClick={onRevoirVisite}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Revoir la visite guidée
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
