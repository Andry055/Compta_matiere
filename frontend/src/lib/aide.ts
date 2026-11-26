import { api } from "./api";

/** Événement global déclenché par « Revoir la visite guidée » dans le menu. */
export const EVENEMENT_REVOIR_VISITE = "cm:revoir-visite";

export interface BoutonAide {
  id: string;
  label: string;
  section: string;
  /** Où se trouve le contrôle : menu latéral, en-tête ou page. */
  emplacement?: "menu" | "entete" | "page";
  /** Valeur de l'attribut data-guide à mettre en surbrillance. */
  target?: string;
  /** Texte du bouton à chercher dans la page quand data-guide manque. */
  recherche?: string;
  titre: string;
  desc: string;
  what: string;
  need: string;
  who: string;
}

export interface EtatAide {
  boutons: BoutonAide[];
  /** Le guide automatique n'a jamais encore été présenté à cet utilisateur. */
  auto: boolean;
}

/**
 * Boutons du rôle connecté qui n'ont pas encore été expliqués, et droit de
 * lancer le guide automatique une seule fois.
 * `null` = API injoignable : la visite ne démarre pas et ne bloque rien.
 */
export async function fetchAideRestante(): Promise<EtatAide | null> {
  try {
    const { data } = await api.get("/api/aide/restante", { timeout: 5000 });
    const boutons = data?.data?.boutons;
    if (!Array.isArray(boutons)) return { boutons: [], auto: false };
    return {
      boutons: boutons.filter(
        (b: unknown): b is BoutonAide =>
          !!b &&
          typeof b === "object" &&
          typeof (b as BoutonAide).id === "string" &&
          typeof (b as BoutonAide).titre === "string"
      ),
      auto: data?.data?.auto === true,
    };
  } catch {
    return null;
  }
}

/**
 * Catalogue complet des boutons du rôle, avec l'état "déjà expliqué".
 * Sert à l'onglet « Tous les boutons » de l'Assistant. `null` = API en échec.
 */
export async function fetchAideCatalogue(): Promise<
  Array<BoutonAide & { vu: boolean }> | null
> {
  try {
    const { data } = await api.get("/api/aide/restante", {
      params: { tous: 1 },
      timeout: 5000,
    });
    const boutons = data?.data?.boutons;
    if (!Array.isArray(boutons)) return [];
    return boutons
      .filter(
        (b: unknown): b is BoutonAide & { vu: boolean } =>
          !!b &&
          typeof b === "object" &&
          typeof (b as BoutonAide).id === "string"
      )
      .map((b) => ({ ...b, vu: b.vu === true }));
  } catch {
    return null;
  }
}

/**
 * Mémorise que le guide automatique a été présenté. Le drapeau reste vrai
 * même après « Revoir la visite guidée » : seule la première ouverture lance
 * le guide toute seule.
 */
export async function marquerAideAutoFaite(): Promise<boolean> {
  try {
    await api.post("/api/aide/auto-vue", {}, { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

/** Enregistre immédiatement un bouton comme expliqué. */
export async function marquerAideVu(bouton: string): Promise<boolean> {
  try {
    await api.post("/api/aide/vu", { data: { bouton } }, { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}

/** Vide l'historique de l'utilisateur pour relancer toute la visite. */
export async function reinitialiserAide(): Promise<boolean> {
  try {
    await api.post("/api/aide/reinitialiser", {}, { timeout: 5000 });
    return true;
  } catch {
    return false;
  }
}
