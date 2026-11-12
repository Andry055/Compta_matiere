import { useEffect, useRef, useState } from "react"
import { LogOut } from "lucide-react"

interface BoutonDeconnexionProps {
  onLogout: () => void
}

/**
 * Bouton de déconnexion du bandeau supérieur : la confirmation s'affiche dans
 * un pop-over ancré sous l'icône (et non dans la boîte de dialogue native du
 * navigateur), aligné à droite pour rester dans la fenêtre sur mobile.
 */
export function BoutonDeconnexion({ onLogout }: BoutonDeconnexionProps) {
  const [ouvert, setOuvert] = useState(false)
  const conteneurRef = useRef<HTMLDivElement>(null)

  // Fermeture au clic extérieur
  useEffect(() => {
    if (!ouvert) return
    const fermer = (event: MouseEvent) => {
      if (
        conteneurRef.current &&
        !conteneurRef.current.contains(event.target as Node)
      ) {
        setOuvert(false)
      }
    }
    document.addEventListener("mousedown", fermer)
    return () => document.removeEventListener("mousedown", fermer)
  }, [ouvert])

  // Fermeture au clavier
  useEffect(() => {
    if (!ouvert) return
    const surTouche = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOuvert(false)
    }
    document.addEventListener("keydown", surTouche)
    return () => document.removeEventListener("keydown", surTouche)
  }, [ouvert])

  const confirmer = () => {
    setOuvert(false)
    onLogout()
  }

  return (
    <div ref={conteneurRef} className="relative">
      <button
        onClick={() => setOuvert((valeur) => !valeur)}
        className="inline-flex items-center justify-center h-9 w-9 rounded-lg border border-border bg-background transition-colors hover:bg-destructive hover:text-destructive-foreground"
        title="Se déconnecter"
        aria-expanded={ouvert}
        aria-haspopup="dialog"
      >
        <LogOut className="h-4 w-4" />
        <span className="sr-only">Se déconnecter</span>
      </button>

      {ouvert && (
        <div
          role="dialog"
          aria-label="Confirmation de déconnexion"
          className="cm-modal absolute right-0 top-full mt-2 w-72 rounded-lg border border-border p-4 z-50 text-left"
        >
          <div className="text-sm font-medium text-foreground">
            Se déconnecter ?
          </div>
          <div className="mt-1 text-xs leading-5 text-muted-foreground">
            Votre session sera fermée sur cet appareil.
          </div>
          <div className="mt-4 flex gap-2">
            <button
              onClick={() => setOuvert(false)}
              className="flex-1 whitespace-nowrap rounded-lg border border-border px-3 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-muted/50"
            >
              Annuler
            </button>
            <button
              onClick={confirmer}
              className="flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-destructive px-3 py-1.5 text-sm text-destructive-foreground transition-colors hover:bg-destructive/90"
            >
              <LogOut className="h-3.5 w-3.5" />
              Se déconnecter
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
