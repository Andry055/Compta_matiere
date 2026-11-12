import { Moon, Sun } from "lucide-react"
import { useEffect, useState } from "react"
import {
  EVENEMENT_THEME,
  appliquerTheme,
  themeEnregistre,
  type ThemePreference,
} from "../lib/theme"

/**
 * Bouton de thème du tableau de bord.
 *
 * Même comportement que le bouton de l'écran de connexion : un clic bascule
 * directement clair ↔ sombre (plus de cycle à trois états), et l'icône
 * affichée correspond toujours au thème RÉELLEMENT appliqué au document —
 * y compris quand le thème vient des Paramètres ou de la base au démarrage.
 */
export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemePreference>(() => themeEnregistre())
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
    // Resynchronise l'icône si le thème a changé ailleurs (Paramètres, base).
    setTheme(themeEnregistre())
    const surChangement = (evenement: Event) => {
      const detail = (evenement as CustomEvent<ThemePreference>).detail
      if (detail === "light" || detail === "dark" || detail === "system") {
        setTheme(detail)
      }
    }
    window.addEventListener(EVENEMENT_THEME, surChangement)
    return () => window.removeEventListener(EVENEMENT_THEME, surChangement)
  }, [])

  const basculerTheme = () => {
    const sombreActif =
      theme === "dark" ||
      (theme === "system" &&
        window.matchMedia("(prefers-color-scheme: dark)").matches)
    const suivant: ThemePreference = sombreActif ? "light" : "dark"
    appliquerTheme(suivant)
    setTheme(suivant)
  }

  if (!mounted) {
    return (
      <button className="cm-btn-ghost inline-flex items-center justify-center h-9 w-9 rounded-lg transition-colors">
        <Sun className="h-4 w-4" />
        <span className="sr-only">Changer le thème</span>
      </button>
    )
  }

  const sombre =
    theme === "dark" ||
    (theme === "system" &&
      window.matchMedia("(prefers-color-scheme: dark)").matches)
  const libelle = sombre ? "Activer le mode clair" : "Activer le mode sombre"

  return (
    <button
      onClick={basculerTheme}
      className="cm-btn-ghost inline-flex items-center justify-center h-9 w-9 rounded-lg transition-colors"
      title={libelle}
      aria-label={libelle}
      aria-pressed={sombre}
    >
      {sombre ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
    </button>
  )
}
