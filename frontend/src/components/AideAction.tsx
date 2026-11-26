import { useEffect, useState } from "react"
import { BookOpen, HelpCircle, X } from "lucide-react"
import { ActionAide, fetchAidesActions } from "../lib/assistant"

interface AideActionProps {
  /** Code stable défini côté serveur (ex. « demande.creer »). */
  code: string
  /** Classe du bouton d'aide (taille / couleur). */
  className?: string
}

/**
 * Bouton « ? » qui ouvre un pop-up expliquant une action.
 *
 * L'explication est lue depuis la base (content-type `action-aide`) et n'est
 * affichée que si elle est autorisée pour le rôle de l'utilisateur connecté.
 * Le bouton ne s'affiche pas si aucune explication ne correspond au code.
 */
export function AideAction({ code, className }: AideActionProps) {
  const [aide, setAide] = useState<ActionAide | null>(null)
  const [ouvert, setOuvert] = useState(false)

  useEffect(() => {
    let actif = true
    fetchAidesActions().then((liste) => {
      if (actif) setAide(liste.find((a) => a.code === code) || null)
    })
    return () => {
      actif = false
    }
  }, [code])

  useEffect(() => {
    if (!ouvert) return
    const surEchap = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOuvert(false)
    }
    document.addEventListener("keydown", surEchap)
    return () => document.removeEventListener("keydown", surEchap)
  }, [ouvert])

  if (!aide) return null

  return (
    <>
      <button
        type="button"
        onClick={(event) => {
          event.stopPropagation()
          setOuvert(true)
        }}
        className={
          className ??
          "inline-flex h-7 w-7 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        }
        title={`Aide : ${aide.titre}`}
        aria-label={`Aide : ${aide.titre}`}
      >
        <HelpCircle className="h-4 w-4" />
      </button>

      {ouvert && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Explication : ${aide.titre}`}
          onClick={() => setOuvert(false)}
        >
          <div
            className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-xl border border-border bg-background p-5 shadow-2xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <BookOpen className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                {aide.module && (
                  <div className="text-[11px] font-medium uppercase tracking-wide text-primary">
                    {aide.module}
                  </div>
                )}
                <h3 className="text-base font-semibold text-foreground">
                  {aide.titre}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setOuvert(false)}
                className="rounded-md p-1 text-muted-foreground hover:bg-muted"
                aria-label="Fermer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {aide.description && (
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                {aide.description}
              </p>
            )}

            {aide.etapes.length > 0 && (
              <ol className="mt-4 space-y-2.5">
                {aide.etapes.map((etape, index) => (
                  <li key={index} className="flex gap-2.5 text-sm leading-5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold text-primary">
                      {index + 1}
                    </span>
                    <span className="text-foreground">{etape}</span>
                  </li>
                ))}
              </ol>
            )}

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setOuvert(false)}
                className="rounded-lg bg-primary px-4 py-1.5 text-sm text-primary-foreground hover:bg-primary/90"
              >
                Compris
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
