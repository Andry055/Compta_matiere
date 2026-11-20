import { api } from "./api";

/**
 * Paramètres système persistés côté Strapi
 * (single type `api::parametre-systeme.parametre-systeme`).
 *
 * L'écran Paramètres lit ces valeurs au chargement et enregistre chaque
 * section via PUT : la base est la source de vérité, le formulaire n'est
 * qu'un reflet.
 */
export interface ParametresSysteme {
  // Sécurité
  passwordExpiry: number;
  sessionTimeout: number;
  twoFactorEnabled: boolean;
  // Système
  backupFrequency: string;
  logLevel: string;
  maxFileSize: number;
  maintenanceMode: boolean;
  // Notifications
  emailNotifications: boolean;
  pushNotifications: boolean;
  smsNotifications: boolean;
  alertThreshold: number;
  // Apparence
  theme: string;
  language: string;
  dateFormat: string;
  timezone: string;
  // Général
  companyName: string;
  companyEmail: string;
  supportEmail: string;
  maxUsers: number;
  // Affichage
  miniJournalPageSize: number;
}

export type CleParametres = keyof ParametresSysteme;

/** Valeurs de repli (serveur injoignable) — identiques aux défauts du schéma. */
export const PARAMETRES_PAR_DEFAUT: ParametresSysteme = {
  passwordExpiry: 90,
  sessionTimeout: 30,
  twoFactorEnabled: false,
  backupFrequency: "daily",
  logLevel: "info",
  maxFileSize: 10,
  maintenanceMode: false,
  emailNotifications: true,
  pushNotifications: true,
  smsNotifications: false,
  alertThreshold: 5,
  theme: "auto",
  language: "fr",
  dateFormat: "dd/mm/yyyy",
  timezone: "Europe/Paris",
  companyName: "ComptaMatiere",
  companyEmail: "admin@company.com",
  supportEmail: "support@company.com",
  maxUsers: 100,
  miniJournalPageSize: 10,
};

/** Clé du formulaire → nom du champ côté API (snake_case). */
const CHAMP_API: Record<CleParametres, string> = {
  passwordExpiry: "password_expiry",
  sessionTimeout: "session_timeout",
  twoFactorEnabled: "two_factor_enabled",
  backupFrequency: "backup_frequency",
  logLevel: "log_level",
  maxFileSize: "max_file_size",
  maintenanceMode: "maintenance_mode",
  emailNotifications: "email_notifications",
  pushNotifications: "push_notifications",
  smsNotifications: "sms_notifications",
  alertThreshold: "alert_threshold",
  theme: "theme",
  language: "language",
  dateFormat: "date_format",
  timezone: "timezone",
  companyName: "company_name",
  companyEmail: "company_email",
  supportEmail: "support_email",
  maxUsers: "max_users",
  miniJournalPageSize: "mini_journal_page_size",
};

type ReponseApi = Record<string, unknown>;

function mapperDepuisApi(row: ReponseApi): ParametresSysteme {
  const resultat = { ...PARAMETRES_PAR_DEFAUT };
  for (const [cle, champ] of Object.entries(CHAMP_API) as Array<
    [CleParametres, string]
  >) {
    const valeur = row[champ];
    if (valeur === null || valeur === undefined) continue;
    if (typeof PARAMETRES_PAR_DEFAUT[cle] === "boolean") {
      (resultat[cle] as boolean) = valeur === true;
    } else if (typeof PARAMETRES_PAR_DEFAUT[cle] === "number") {
      const nombre = Number(valeur);
      if (Number.isFinite(nombre)) (resultat[cle] as number) = nombre;
    } else {
      (resultat[cle] as string) = String(valeur);
    }
  }
  return resultat;
}

function mapperVersApi(patch: Partial<ParametresSysteme>): ReponseApi {
  const data: ReponseApi = {};
  for (const [cle, valeur] of Object.entries(patch)) {
    const champ = CHAMP_API[cle as CleParametres];
    if (champ && valeur !== undefined) data[champ] = valeur;
  }
  return data;
}

/**
 * Taille de page du mini-journal, bornée à [1 ; 50].
 * Source de vérité : paramètre système persisté en base, repli sur 5.
 */
export async function fetchTaillePageMiniJournal(): Promise<number> {
  try {
    const parametres = await fetchParametres();
    const taille = Number(parametres.miniJournalPageSize);
    if (Number.isFinite(taille)) {
      return Math.min(50, Math.max(1, Math.trunc(taille)));
    }
  } catch {
    // Serveur injoignable : la pagination reste utilisable (10 par défaut).
  }
  return PARAMETRES_PAR_DEFAUT.miniJournalPageSize;
}

/** Lit les paramètres en base. Lève si l'API est injoignable. */
export async function fetchParametres(): Promise<ParametresSysteme> {
  const { data } = await api.get("/api/parametre-systeme", { timeout: 10000 });
  const row = data?.data;
  if (!row || typeof row !== "object") {
    throw new Error("La réponse du serveur pour les paramètres est invalide.");
  }
  return mapperDepuisApi(row as ReponseApi);
}

/**
 * Enregistre une partie des paramètres (une section de l'écran).
 * PUT /api/parametre-systeme — réservé au rôle administrateur côté serveur.
 */
export async function enregistrerParametres(
  patch: Partial<ParametresSysteme>
): Promise<ParametresSysteme> {
  const { data } = await api.put(
    "/api/parametre-systeme",
    { data: mapperVersApi(patch) },
    { timeout: 15000 }
  );
  return mapperDepuisApi((data?.data ?? {}) as ReponseApi);
}

/**
 * Change le mot de passe du compte connecté (route native Strapi).
 * L'ancien mot de passe est vérifié par le serveur.
 */
export async function changerMotDePasse(
  currentPassword: string,
  password: string,
  passwordConfirmation: string
): Promise<void> {
  await api.post(
    "/api/auth/change-password",
    { currentPassword, password, passwordConfirmation },
    { timeout: 15000 }
  );
}

/** Message d'erreur lisible d'une réponse Strapi/axios. */
export function messageErreurParametres(err: unknown): string {
  const reponse = (err as { response?: { data?: { error?: unknown } } })
    ?.response?.data?.error;
  if (typeof reponse === "string") return reponse;
  if (reponse && typeof reponse === "object" && "message" in reponse) {
    const message = (reponse as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  if (
    Array.isArray(reponse) &&
    reponse.length > 0 &&
    typeof reponse[0] === "object"
  ) {
    const message = (reponse[0] as { message?: unknown }).message;
    if (typeof message === "string" && message) return message;
  }
  if (err instanceof Error && err.message) return err.message;
  return "Enregistrement impossible. Vérifiez que le serveur est démarré.";
}
