import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Pause, Play, SkipForward, X } from "lucide-react";
import {
  EVENEMENT_REVOIR_VISITE,
  fetchAideRestante,
  marquerAideAutoFaite,
  marquerAideVu,
  reinitialiserAide,
  type BoutonAide,
} from "../lib/aide";

const DUREE_ETAPE_MS = 9000;
const CLE_REPORTEE = "cm_aide_reportee";

interface VisiteGuideeProps {
  /** Rôle métier courant. Le serveur reste l'autorité sur les boutons. */
  role: string | null;
  /** Ouvre le menu si la cible est hors écran (mobile / barre repliée). */
  onAfficherMenu?: () => void;
  /** Ferme le menu pour laisser voir un bouton de la page. */
  onMasquerMenu?: () => void;
  /** Ouvre la rubrique qui contient l'action expliquée. */
  onSectionChange?: (section: string) => void;
}

function estVisible(element: HTMLElement | null): boolean {
  if (!element) return false;
  const rect = element.getBoundingClientRect();
  const style = window.getComputedStyle(element);
  return (
    rect.width > 0 &&
    rect.height > 0 &&
    style.display !== "none" &&
    style.visibility !== "hidden"
  );
}

interface PositionPopup {
  top: number;
  left: number;
  placement: "right" | "bottom" | "top";
}

const MARGE_POPUP = 14;
const ECART_POPUP = 14;

/**
 * Place le pop-up près du bouton surligné, sans le recouvrir :
 * - à droite pour les boutons du menu latéral ;
 * - en dessous quand la place le permet ;
 * - au-dessus sinon. La position est toujours ramenée dans l'écran.
 */
export function positionnerPopup(
  rect: DOMRect,
  largeur: number,
  hauteur: number,
  largeurEcran: number,
  hauteurEcran: number
): PositionPopup {
  const borner = (valeur: number, min: number, max: number) =>
    Math.min(Math.max(valeur, min), Math.max(min, max));
  const espaceDroite = largeurEcran - rect.right - ECART_POPUP - MARGE_POPUP;
  const espaceBas = hauteurEcran - rect.bottom - ECART_POPUP - MARGE_POPUP;
  const espaceHaut = rect.top - ECART_POPUP - MARGE_POPUP;

  // Menu latéral : on se place à droite de la rubrique, à hauteur du bouton.
  if (rect.right < largeurEcran * 0.38 && espaceDroite >= largeur) {
    return {
      placement: "right",
      left: rect.right + ECART_POPUP,
      top: borner(
        rect.top + rect.height / 2 - hauteur / 2,
        MARGE_POPUP,
        hauteurEcran - hauteur - MARGE_POPUP
      ),
    };
  }

  const enDessous = espaceBas >= hauteur || espaceBas >= espaceHaut;
  return {
    placement: enDessous ? "bottom" : "top",
    left: borner(
      rect.left + rect.width / 2 - largeur / 2,
      MARGE_POPUP,
      largeurEcran - largeur - MARGE_POPUP
    ),
    top: borner(
      enDessous ? rect.bottom + ECART_POPUP : rect.top - hauteur - ECART_POPUP,
      MARGE_POPUP,
      hauteurEcran - hauteur - MARGE_POPUP
    ),
  };
}

function normaliserTexte(texte: string): string {
  return texte
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Recherche le bouton visible dont le texte correspond à l'action expliquée. */
function trouverBoutonParTexte(recherche: string): HTMLElement | null {
  const terme = normaliserTexte(recherche);
  if (!terme) return null;
  const candidats = Array.from(
    document.querySelectorAll<HTMLElement>('button, a, [role="button"]')
  );
  for (const candidat of candidats) {
    if (candidat.closest(".vg-popup")) continue;
    if (candidat.hasAttribute("data-guide-section")) continue;
    const texte = normaliserTexte(
      candidat.innerText ||
        candidat.getAttribute("aria-label") ||
        candidat.getAttribute("title") ||
        ""
    );
    if (texte.includes(terme) && estVisible(candidat)) return candidat;
  }
  return null;
}

/**
 * Visite guidée automatique de première utilisation.
 *
 * - démarre seule après une connexion (ou juste après le changement du mot de
 *   passe temporaire) si le serveur renvoie des boutons restants ;
 * - met en surbrillance le bouton du menu, assombrit le reste et bloque les
 *   clics pendant la visite ;
 * - pop-up ancré à côté du bouton surligné, avec 4 textes, barre de 9 s,
 *   pause, suivant, passer ;
 * - Échap quitte la visite ; les boutons déjà expliqués restent enregistrés.
 */
export function VisiteGuidee({
  role,
  onAfficherMenu,
  onMasquerMenu,
  onSectionChange,
}: VisiteGuideeProps) {
  const [boutons, setBoutons] = useState<BoutonAide[]>([]);
  const [index, setIndex] = useState(0);
  const [active, setActive] = useState(false);
  const [pause, setPause] = useState(false);
  const [progression, setProgression] = useState(0);
  const [mesure, setMesure] = useState<{
    rect: DOMRect;
    boutonId: string;
  } | null>(null);
  const [position, setPosition] = useState<PositionPopup | null>(null);
  // Aucune cible trouvée pour cette étape : on retombe sur le pop-up centré.
  const [cibleAbsente, setCibleAbsente] = useState(false);
  const [finie, setFinie] = useState(false);
  const dialogRef = useRef<HTMLDivElement | null>(null);
  const marquesRef = useRef<Set<string>>(new Set());
  // La prop peut être une fonction inline : on la lit par référence pour que
  // le démarrage automatique ne soit pas relancé à chaque rendu du parent.
  const afficherMenuRef = useRef(onAfficherMenu);
  afficherMenuRef.current = onAfficherMenu;
  const masquerMenuRef = useRef(onMasquerMenu);
  masquerMenuRef.current = onMasquerMenu;
  const changerSectionRef = useRef(onSectionChange);
  changerSectionRef.current = onSectionChange;

  const bouton = active && !finie ? boutons[index] : null;
  // Une mesure ne vaut que pour le bouton qu'elle a mesuré : évite d'afficher
  // brièvement le pop-up à l'ancien emplacement pendant un changement d'étape.
  const rect =
    mesure && bouton && mesure.boutonId === bouton.id ? mesure.rect : null;

  // Nouvelle étape : on masque l'ancienne position le temps de mesurer.
  useEffect(() => {
    setPosition(null);
    setCibleAbsente(false);
  }, [bouton?.id]);

  // Positionnement après rendu, pour connaître la hauteur réelle du pop-up.
  useLayoutEffect(() => {
    if (!rect || !bouton || !dialogRef.current) return;
    const mesurer = () => {
      const popup = dialogRef.current;
      if (!popup) return;
      const { width, height } = popup.getBoundingClientRect();
      setPosition(
        positionnerPopup(rect, width, height, window.innerWidth, window.innerHeight)
      );
    };
    mesurer();
    const observateur = new ResizeObserver(mesurer);
    observateur.observe(dialogRef.current);
    window.addEventListener("resize", mesurer);
    return () => {
      observateur.disconnect();
      window.removeEventListener("resize", mesurer);
    };
  }, [rect, bouton]);

  const demarrer = useCallback((liste: BoutonAide[]) => {
    if (liste.length === 0) return;
    setBoutons(liste);
    setIndex(0);
    setProgression(0);
    setPause(false);
    setFinie(false);
    setActive(true);
    afficherMenuRef.current?.();
    // Dès que le guide est présenté (automatiquement ou manuellement), on le
    // mémorise en base : il ne se relancera plus tout seul à l'ouverture.
    void marquerAideAutoFaite();
  }, []);

  const chargerEtDemarrer = useCallback(async () => {
    const etat = await fetchAideRestante();
    if (!etat || etat.boutons.length === 0 || !etat.auto) return;
    try {
      // Une visite déjà passée dans cette session reste passée, même si
      // l'écriture du drapeau serveur a échoué.
      if (sessionStorage.getItem(CLE_REPORTEE) === "1") return;
    } catch {
      /* navigation privée : le serveur reste l'autorité */
    }
    demarrer(etat.boutons);
  }, [demarrer]);

  // Démarrage automatique : uniquement si le serveur confirme que le guide
  // n'a jamais encore été présenté à cet utilisateur. Les ouvertures suivantes
  // ne le relancent pas ; « Revoir la visite guidée » reste disponible.
  useEffect(() => {
    if (!role) return;
    void chargerEtDemarrer();
  }, [role, chargerEtDemarrer]);

  // « Revoir la visite guidée » : vide l'historique puis relance.
  useEffect(() => {
    const relancer = async () => {
      const ok = await reinitialiserAide();
      if (!ok) return;
      marquesRef.current.clear();
      try {
        sessionStorage.removeItem(CLE_REPORTEE);
      } catch {
        /* ignore */
      }
      const etat = await fetchAideRestante();
      if (etat && etat.boutons.length > 0) demarrer(etat.boutons);
    };
    window.addEventListener(EVENEMENT_REVOIR_VISITE, relancer);
    return () => window.removeEventListener(EVENEMENT_REVOIR_VISITE, relancer);
  }, [demarrer]);

  // Surbrillance : bouton d'en-tête, bouton de page, puis repli sur la
  // rubrique du menu. Une étape de page ouvre d'abord la bonne rubrique.
  useEffect(() => {
    if (!bouton) return;
    const emplacement = bouton.emplacement || (bouton.target ? "page" : "menu");
    if (emplacement === "page" && bouton.section && bouton.section !== "global") {
      changerSectionRef.current?.(bouton.section);
    }
    if (emplacement === "menu") {
      afficherMenuRef.current?.();
    } else {
      masquerMenuRef.current?.();
    }

    let vivant = true;
    const trouverCible = () => {
      if (bouton.target) {
        const parAttribut = document.querySelector<HTMLElement>(
          `[data-guide="${bouton.target}"]`
        );
        if (estVisible(parAttribut)) return parAttribut;
      }
      const recherche = bouton.recherche || (emplacement === "page" ? bouton.label : "");
      if (recherche) {
        const parTexte = trouverBoutonParTexte(recherche);
        if (parTexte) return parTexte;
      }
      return document.querySelector<HTMLElement>(
        `[data-guide-section="${bouton.section}"]`
      );
    };
    const mesurer = () => {
      if (!vivant) return;
      const cible = trouverCible();
      if (!estVisible(cible)) {
        setMesure(null);
        setCibleAbsente(true);
        return;
      }
      const r = cible!.getBoundingClientRect();
      setCibleAbsente(false);
      setMesure({ rect: r, boutonId: bouton.id });
    };

    // Mesures échelonnées : rendu de la rubrique, animation du menu, puis
    // chargement des données de la page.
    const premier = window.setTimeout(mesurer, 120);
    const second = window.setTimeout(mesurer, 380);
    const troisieme = window.setTimeout(mesurer, 850);
    window.addEventListener("resize", mesurer);
    window.addEventListener("scroll", mesurer, true);
    return () => {
      vivant = false;
      window.clearTimeout(premier);
      window.clearTimeout(second);
      window.clearTimeout(troisieme);
      window.removeEventListener("resize", mesurer);
      window.removeEventListener("scroll", mesurer, true);
    };
  }, [bouton]);

  // Enregistrement immédiat + focus du dialogue à chaque étape.
  useEffect(() => {
    if (!bouton) return;
    setProgression(0);
    const minuteur = window.setTimeout(() => dialogRef.current?.focus(), 30);
    if (!marquesRef.current.has(bouton.id)) {
      marquesRef.current.add(bouton.id);
      void marquerAideVu(bouton.id);
    }
    return () => window.clearTimeout(minuteur);
  }, [bouton]);

  const terminer = useCallback(() => {
    setActive(false);
    setMesure(null);
    setFinie(true);
    window.setTimeout(() => setFinie(false), 7000);
  }, []);

  const suivant = useCallback(() => {
    if (index + 1 >= boutons.length) {
      terminer();
      return;
    }
    setIndex(index + 1);
    setProgression(0);
    setPause(false);
  }, [index, boutons.length, terminer]);

  const passer = useCallback(() => {
    setActive(false);
    setMesure(null);
    setPause(false);
    try {
      sessionStorage.setItem(CLE_REPORTEE, "1");
    } catch {
      /* ignore */
    }
  }, []);

  // Barre de progression : 100 pas de 100 ms = 9 secondes. Aucune animation
  // CSS ne porte l'information, donc prefers-reduced-motion est respecté.
  useEffect(() => {
    if (!active || finie || pause || !bouton) return;
    const pas = 100 / (DUREE_ETAPE_MS / 100);
    const minuteur = window.setInterval(() => {
      setProgression((valeur) => Math.min(100, valeur + pas));
    }, 100);
    return () => window.clearInterval(minuteur);
  }, [active, finie, pause, bouton, index]);

  useEffect(() => {
    if (progression < 100 || !active || finie) return;
    suivant();
  }, [progression, active, finie, suivant]);

  // Clavier : Échap quitte, flèche droite avance, Espace met en pause.
  useEffect(() => {
    if (!active || finie) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        passer();
        return;
      }
      if (event.key === "ArrowRight") {
        event.preventDefault();
        suivant();
        return;
      }
      if (event.key === " ") {
        const cible = event.target as HTMLElement | null;
        if (cible && /^(BUTTON|INPUT|TEXTAREA|SELECT|A)$/.test(cible.tagName)) {
          return;
        }
        event.preventDefault();
        setPause((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [active, finie, passer, suivant]);

  if (!active && !finie) return null;

  return (
    <>
      <style>{`
        .vg-blocage { position: fixed; inset: 0; z-index: 9998; }
        .vg-projecteur {
          position: fixed; z-index: 9999; pointer-events: none;
          border: 2px solid #2dd4bf; border-radius: 10px;
          box-shadow: 0 0 0 9999px rgba(2, 12, 24, .68), 0 0 0 5px rgba(45, 212, 191, .22);
          transition: top .2s ease, left .2s ease, width .2s ease, height .2s ease;
        }
        .vg-popup {
          position: fixed; z-index: 10000; left: 50%; bottom: max(16px, env(safe-area-inset-bottom));
          transform: translateX(-50%); width: min(720px, calc(100vw - 24px));
          max-height: min(78vh, 620px); overflow-y: auto; box-sizing: border-box;
          padding: 18px 18px 14px; border-radius: 14px; color: #e6f2f8;
          background: #071d2b; border: 1px solid #136079;
          box-shadow: 0 24px 60px rgba(0, 0, 0, .45);
          animation: vg-entree .18s ease-out;
          outline: none;
        }
        .vg-popup--ancre {
          left: 0; top: 0; bottom: auto; transform: none;
          width: min(520px, calc(100vw - 28px));
          max-height: min(76vh, 560px);
          animation: vg-entree-ancre .2s ease-out;
        }
        .vg-popup--ancre[data-placement="right"] { animation-name: vg-entree-droite; }
        .vg-popup--ancre[data-placement="bottom"] { animation-name: vg-entree-bas; }
        .vg-popup--ancre[data-placement="top"] { animation-name: vg-entree-haut; }
        .vg-indicateur {
          position: fixed; z-index: 9999; width: 12px; height: 12px;
          pointer-events: none; color: #2dd4bf;
        }
        .vg-indicateur::before {
          content: ""; position: absolute; inset: 0; margin: auto;
          width: 0; height: 0; border-style: solid;
          filter: drop-shadow(0 0 5px rgba(45, 212, 191, .95));
        }
        .vg-indicateur--gauche::before {
          border-width: 6px 9px 6px 0;
          border-color: transparent #2dd4bf transparent transparent;
          animation: vg-dir-gauche 1.1s ease-in-out infinite;
        }
        .vg-indicateur--haut::before {
          border-width: 0 6px 9px 6px;
          border-color: transparent transparent #2dd4bf transparent;
          animation: vg-dir-haut 1.1s ease-in-out infinite;
        }
        .vg-indicateur--bas::before {
          border-width: 9px 6px 0 6px;
          border-color: #2dd4bf transparent transparent transparent;
          animation: vg-dir-bas 1.1s ease-in-out infinite;
        }
        .vg-entete { display: flex; align-items: flex-start; gap: 12px; }
        .vg-compteur {
          flex: 0 0 auto; padding: 4px 8px; border: 1px solid #136079;
          font-size: 11px; font-weight: 700; letter-spacing: .04em; color: #7dd3fc;
        }
        .vg-titre { margin: 0; font-size: 17px; line-height: 1.25; font-weight: 700; color: #f0f9ff; }
        .vg-desc { margin: 4px 0 0; font-size: 12.5px; line-height: 1.45; color: #9fc3d4; }
        .vg-fermer {
          margin-left: auto; flex: 0 0 auto; display: grid; place-items: center;
          width: 30px; height: 30px; border: 0; border-radius: 6px; cursor: pointer;
          background: transparent; color: #9fc3d4;
        }
        .vg-fermer:hover { background: #0d3346; color: #fff; }
        .vg-blocs { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; margin: 14px 0 12px; }
        .vg-bloc { padding: 10px; border: 1px solid #0f4257; background: #062432; }
        .vg-bloc h4 { margin: 0 0 4px; font-size: 10.5px; letter-spacing: .06em; text-transform: uppercase; color: #4dd6c7; }
        .vg-bloc p { margin: 0; font-size: 12px; line-height: 1.45; color: #c6dde8; }
        .vg-barre { height: 5px; background: #0b3345; overflow: hidden; }
        .vg-barre > span { display: block; height: 100%; background: linear-gradient(90deg, #0ea5e9, #2dd4bf); }
        .vg-meta { display: flex; align-items: center; gap: 8px; margin-top: 6px; font-size: 10.5px; color: #7fa7ba; }
        .vg-actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
        .vg-btn {
          display: inline-flex; align-items: center; justify-content: center; gap: 6px;
          min-height: 36px; padding: 0 12px; border-radius: 8px; border: 1px solid #14637c;
          background: #082a3a; color: #d9edf5; font-size: 12.5px; font-weight: 600; cursor: pointer;
          font-family: inherit;
        }
        .vg-btn:hover { background: #0d3b50; }
        .vg-btn--principal { background: #0e7490; border-color: #0e7490; color: #fff; }
        .vg-btn--principal:hover { background: #0891b2; }
        .vg-btn:focus-visible, .vg-fermer:focus-visible { outline: 2px solid #5eead4; outline-offset: 2px; }
        .vg-fin {
          position: fixed; z-index: 10000; left: 50%; bottom: 20px; transform: translateX(-50%);
          width: min(560px, calc(100vw - 24px)); display: flex; align-items: center; gap: 10px;
          padding: 12px 14px; border-radius: 10px; border: 1px solid #136079;
          background: #062432; color: #e6f2f8; box-shadow: 0 18px 40px rgba(0, 0, 0, .35);
          font-size: 13px;
        }
        @media (max-width: 640px) {
          .vg-blocs { grid-template-columns: 1fr; gap: 7px; }
          .vg-popup { max-height: 72vh; padding: 15px 14px 12px; }
          .vg-popup--ancre { width: calc(100vw - 20px); max-height: 66vh; }
          .vg-titre { font-size: 15.5px; }
          .vg-actions .vg-btn { flex: 1 1 auto; }
        }
        @media (prefers-reduced-motion: reduce) {
          .vg-projecteur { transition: none; }
          .vg-popup { animation: none; }
          .vg-indicateur::before { animation: none; }
        }
        @keyframes vg-entree { from { opacity: 0; transform: translate(-50%, 8px); } to { opacity: 1; transform: translate(-50%, 0); } }
        @keyframes vg-entree-ancre { from { opacity: 0; transform: translateY(8px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes vg-entree-droite { from { opacity: 0; transform: translateX(-10px) scale(.985); } to { opacity: 1; transform: translateX(0) scale(1); } }
        @keyframes vg-entree-bas { from { opacity: 0; transform: translateY(-10px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes vg-entree-haut { from { opacity: 0; transform: translateY(10px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }
        @keyframes vg-dir-gauche { 0%, 100% { transform: translateX(4px); opacity: .5; } 50% { transform: translateX(0); opacity: 1; } }
        @keyframes vg-dir-haut { 0%, 100% { transform: translateY(4px); opacity: .5; } 50% { transform: translateY(0); opacity: 1; } }
        @keyframes vg-dir-bas { 0%, 100% { transform: translateY(-4px); opacity: .5; } 50% { transform: translateY(0); opacity: 1; } }
      `}</style>

      {active && (
        <>
          <div
            className="vg-blocage"
            aria-hidden="true"
            style={{ background: rect ? "transparent" : "rgba(2, 12, 24, .68)" }}
          />
          {rect && (
            <div
              className="vg-projecteur"
              aria-hidden="true"
              style={{
                top: Math.max(4, rect.top - 5),
                left: Math.max(4, rect.left - 5),
                width: rect.width + 10,
                height: rect.height + 10,
              }}
            />
          )}

          {rect && position && (
            <span
              className={`vg-indicateur ${
                position.placement === "right"
                  ? "vg-indicateur--gauche"
                  : position.placement === "bottom"
                    ? "vg-indicateur--haut"
                    : "vg-indicateur--bas"
              }`}
              style={{
                left:
                  position.placement === "right"
                    ? rect.right + 2
                    : rect.left + rect.width / 2 - 6,
                top:
                  position.placement === "right"
                    ? rect.top + rect.height / 2 - 6
                    : position.placement === "bottom"
                      ? rect.bottom + 2
                      : rect.top - 14,
              }}
              aria-hidden="true"
            />
          )}

          {bouton && (
            <div
              key={bouton.id}
              ref={dialogRef}
              role="dialog"
              aria-modal="true"
              aria-labelledby="vg-titre"
              aria-describedby="vg-desc"
              tabIndex={-1}
              className={`vg-popup${rect ? " vg-popup--ancre" : ""}`}
              style={
                rect && position
                  ? { top: position.top, left: position.left }
                  : rect || !cibleAbsente
                    ? { visibility: "hidden" }
                    : undefined
              }
              data-placement={rect ? position?.placement : undefined}
              onKeyDown={(event) => {
                if (event.key !== "Tab") return;
                const focusables = dialogRef.current?.querySelectorAll<HTMLElement>(
                  'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
                );
                if (!focusables || focusables.length === 0) return;
                const premier = focusables[0];
                const dernier = focusables[focusables.length - 1];
                if (event.shiftKey && document.activeElement === premier) {
                  event.preventDefault();
                  dernier.focus();
                } else if (!event.shiftKey && document.activeElement === dernier) {
                  event.preventDefault();
                  premier.focus();
                }
              }}
            >
              <div className="vg-entete">
                <span className="vg-compteur">
                  {index + 1} / {boutons.length}
                </span>
                <div>
                  <h3 id="vg-titre" className="vg-titre">
                    {bouton.titre}
                  </h3>
                  <p id="vg-desc" className="vg-desc">
                    {bouton.desc}
                  </p>
                </div>
                <button
                  type="button"
                  className="vg-fermer"
                  onClick={passer}
                  aria-label="Fermer la visite guidée"
                  title="Fermer la visite guidée"
                >
                  <X size={16} aria-hidden="true" />
                </button>
              </div>

              <div className="vg-blocs">
                <div className="vg-bloc">
                  <h4>Ce qui se passe</h4>
                  <p>{bouton.what}</p>
                </div>
                <div className="vg-bloc">
                  <h4>À prévoir</h4>
                  <p>{bouton.need}</p>
                </div>
                <div className="vg-bloc">
                  <h4>Qui peut l'utiliser</h4>
                  <p>{bouton.who}</p>
                </div>
              </div>

              <div
                className="vg-barre"
                role="progressbar"
                aria-label="Temps avant le bouton suivant"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progression)}
              >
                <span style={{ width: `${progression}%` }} />
              </div>
              <div className="vg-meta" aria-live="polite">
                {pause ? "Visite en pause." : "Passage automatique au bouton suivant."}
              </div>

              <div className="vg-actions">
                <button
                  type="button"
                  className="vg-btn"
                  onClick={() => setPause((v) => !v)}
                  aria-pressed={pause}
                >
                  {pause ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
                  {pause ? "Reprendre" : "Pause"}
                </button>
                <button type="button" className="vg-btn vg-btn--principal" onClick={suivant}>
                  Suivant
                </button>
                <button type="button" className="vg-btn" onClick={passer}>
                  <SkipForward size={14} aria-hidden="true" />
                  Passer la visite
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {finie && (
        <div className="vg-fin" role="status">
          <span aria-hidden="true">✓</span>
          <span>Visite terminée : tous les boutons sont expliqués.</span>
          <button
            type="button"
            className="vg-fermer"
            onClick={() => setFinie(false)}
            aria-label="Fermer le message de fin de visite"
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>
      )}
    </>
  );
}
