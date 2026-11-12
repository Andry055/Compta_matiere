/**
 * Thème de l'application — logique PARTAGÉE par l'écran Paramètres, le bouton
 * du tableau de bord et la connexion.
 *
 * Deux sources, dans cet ordre de priorité :
 *  1. préférence LOCALE du navigateur (clé `theme`, choisie via le bouton du
 *     tableau de bord ou l'écran Paramètres) ;
 *  2. à défaut, valeur enregistrée en base dans les paramètres système
 *     (`theme` : light / dark / auto) — appliquée au démarrage par App.tsx.
 *
 * La valeur stockée reste `light` | `dark` | `system` : c'est le format déjà
 * lu par LoginScreen et l'ancien bouton de thème. La base, elle, utilise
 * `auto` pour suivre le réglage du système.
 */
export type ThemePreference = "light" | "dark" | "system";

const CLE_STOCKAGE = "theme";

/** Événement émis à chaque changement appliqué (bouton, Paramètres, base). */
export const EVENEMENT_THEME = "themechange";

function systemeSombre(): boolean {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

/** Préférence locale, ou `null` si l'utilisateur n'a jamais choisi. */
export function themeLocal(): ThemePreference | null {
  try {
    const valeur = localStorage.getItem(CLE_STOCKAGE);
    if (valeur === "light" || valeur === "dark" || valeur === "system") {
      return valeur;
    }
  } catch {
    /* mode privé : on ignore */
  }
  return null;
}

/** Préférence effective (locale sinon valeur par défaut de l'application). */
export function themeEnregistre(): ThemePreference {
  return themeLocal() ?? "dark";
}

/** Applique une préférence au document et la mémorise localement. */
export function appliquerTheme(theme: ThemePreference) {
  const sombre = theme === "dark" || (theme === "system" && systemeSombre());
  document.documentElement.classList.toggle("dark", sombre);
  try {
    localStorage.setItem(CLE_STOCKAGE, theme);
  } catch {
    /* mode privé : le thème reste appliqué pour la session */
  }
  window.dispatchEvent(
    new CustomEvent<ThemePreference>(EVENEMENT_THEME, { detail: theme })
  );
}

/** Valeur de la base (`light` / `dark` / `auto`) → préférence d'affichage. */
export function themeDepuisValeurApi(valeur: string | null | undefined): ThemePreference {
  if (valeur === "light") return "light";
  if (valeur === "dark") return "dark";
  return "system"; // `auto`, valeur absente ou inconnue : on suit le système
}

/** Réagit aux changements du thème système quand la préférence est « auto ». */
let ecouteSystemeInstallee = false;

export function initialiserTheme() {
  if (ecouteSystemeInstallee) return;
  ecouteSystemeInstallee = true;
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", () => {
    if (themeEnregistre() === "system") {
      document.documentElement.classList.toggle("dark", media.matches);
    }
  });
}
