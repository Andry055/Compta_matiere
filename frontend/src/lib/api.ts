import axios from "axios";
import {
  EntreeRecord,
  SortieRecord,
  StatutEntree,
  StatutSortie,
  EntreeAdmin,
  EntreeLigne,
  ENTREE_ADMIN_VIDE,
  DocumentRef,
  PieceJointeSortie,
} from "./movements";
import {
  TransfertCleValidation,
  TransfertRecord,
  NouveauTransfert,
} from "./transferts";
import { NOMENCLATURES } from "./nomenclature";

/** Libellé de la classe de nomenclature (« 05 » → « Matériel, véhicules et
 *  informatique »), utilisé comme ESPÈCE quand la ligne n'en porte pas :
 *  l'espèce n'est pas saisie pour toutes les pièces, alors que le code de
 *  nomenclature est TOUJOURS enregistré (ligne ou fiche matériel). */
export function libelleEspeceNomenclature(
  code: string | null | undefined
): string {
  if (!code) return "";
  return NOMENCLATURES.find((n) => n.code === code)?.libelle || "";
}

// URL du backend Strapi (définie dans .env : VITE_API_URL)
export const API_URL =
  (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") ||
  "http://127.0.0.1:1337";

export const api = axios.create({
  baseURL: API_URL,
  timeout: 8000,
});

/** URL AFFICHABLE d’un média renvoyé par Strapi (photos des lignes d’entrée,
 *  etc.). L’API renvoie des chemins RELATIFS (`/uploads/xxx.jpg`) ; rendus
 *  tels quels dans une page servie par le front (Vite : autre port, aucun
 *  proxy), le navigateur les demandait au FRONT, qui répondait par la
 *  SPA fallback (200 text/html) : les photos paraissaient perdues alors
 *  qu’elles étaient bien stockées. Les URL absolues, les Data URLs et les
 *  URL de signature sont laissées intactes. */
export function urlMediaAffichable(url: string | null | undefined): string {
  if (!url) return "";
  if (/^(https?:)?\/\//i.test(url) || url.startsWith("data:")) return url;
  return `${API_URL}${url.startsWith("/") ? url : `/${url}`}`;
}

// ---------------------------------------------------------------------------
// Session Strapi (JWT) : connexion Content API
//
// Le jeton est stocké dans localStorage et envoyé automatiquement sur chaque
// requête : c'est lui qui permet au Demandeur de créer et de retrouver SES
// demandes persistées côté serveur.
// ---------------------------------------------------------------------------

const JWT_KEY = "strapi_jwt";
const AUTH_USER_KEY = "strapi_auth_user";

export interface StrapiRole {
  id?: number;
  type?: string;
  code?: string;
  name?: string;
}

export interface StrapiAuthUser {
  id: number;
  documentId?: string;
  username: string;
  email: string;
  department?: string | null;
  fonction?: string | null;
  role?: StrapiRole | null;
  direction?: { id: number; nom_direction: string } | null;
  mustChangePassword?: boolean;
}

/**
 * Résultat distingué de strapiLogin : succès avec JWT, échec d'authentification,
 * ou erreur réseau. Permet à l'appelant de distinguer un refus serveur (403/401)
 * d'une panne réseau, afin de ne pas masquer un échec d'authentification par
 * un repli en mode démo.
 */
export interface StrapiLoginOk {
  ok: true;
  jwt: string;
  user: StrapiAuthUser;
}
export interface StrapiLoginAuthError {
  ok: false;
  code: 'auth_echec';
  status?: number;
}
export interface StrapiLoginNetworkError {
  ok: false;
  code: 'reseau';
}
export type StrapiLoginResult =
  | StrapiLoginOk
  | StrapiLoginAuthError
  | StrapiLoginNetworkError;

export function getStrapiJwt(): string | null {
  try {
    return localStorage.getItem(JWT_KEY);
  } catch {
    return null;
  }
}

/**
 * Rôle RÉEL de l'utilisateur connecté (GET /api/session/role).
 *
 * La réponse de `POST /api/auth/local` ne contient PAS la relation `role` :
 * le contrôleur `auth` du plugin users-permissions assainit l'utilisateur via
 * `strapi.contentAPI.sanitize.output`, qui retire toute relation vers
 * `plugin::users-permissions.user` (non lisible en Content API). Même constat
 * sur `GET /api/users/me`. Sans cette route, l'interface ne connaît pas le
 * rôle du compte authentifié et risque d'afficher une identité codée en dur
 * qui contredit le jeton (signature refusée en 403 par le serveur).
 *
 * Retourne `null` si l'API est injoignable ou le jeton refusé : l'appelant
 * décide alors de son repli.
 */
export async function fetchSessionRole(): Promise<StrapiAuthUser | null> {
  const jwt = getStrapiJwt();
  if (!jwt) return null;
  try {
    const { data } = await api.get("/api/session/role", { timeout: 5000 });
    const u = data?.data;
    if (!u || !u.role) return null;
    return {
      id: u.id,
      documentId: u.documentId,
      username: u.username,
      email: u.email,
      department: u.department ?? null,
      fonction: u.fonction ?? null,
      role: { id: u.role.id, type: u.role.type, name: u.role.name },
      direction: u.direction ?? null,
      mustChangePassword: !!u.mustChangePassword,
    };
  } catch {
    return null;
  }
}

export async function changeOwnPassword(
  currentPassword: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    await api.put(
      "/api/session/password",
      { data: { currentPassword, password: newPassword, confirmPassword: newPassword } },
      { timeout: 10000 }
    );
    return { ok: true };
  } catch (e) {
    const axiosErr = e as { response?: { data?: { error?: { message?: string } } } };
    return {
      ok: false,
      error:
        axiosErr.response?.data?.error?.message ||
        (e instanceof Error ? e.message : "") ||
        "Changement de mot de passe impossible.",
    };
  }
}

export function setStrapiSession(jwt: string, user: StrapiAuthUser) {
  try {
    localStorage.setItem(JWT_KEY, jwt);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
  } catch {
    /* mode privé : on ignore */
  }
}

export function clearStrapiSession() {
  try {
    localStorage.removeItem(JWT_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
  } catch {
    /* ignore */
  }
}

export function getStrapiAuthUser(): StrapiAuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

/**
 * Session Strapi ABSENTE : la requête n'est pas envoyée.
 *
 * En mode DÉMONSTRATION local (LoginScreen, repli hors ligne) l'interface
 * n'a AUCUN jeton : interroger la Content API renvoyait alors 403 sur
 * `/api/sorties`, `/api/entrees` et `/api/entree-lignes` — un flot de 403
 * dans la console qui fait croire à une panne du serveur alors qu'il
 * répond parfaitement. La requête est désormais arrêtée ICI, avant le
 * réseau : aucun 403 n'est produit, et l'appelant bascule sur ses données
 * locales comme prévu.
 *
 * Seule la CONNEXION (`POST /api/auth/local`) est autorisée sans jeton.
 */
export class ErreurSessionAbsente extends Error {
  readonly code = "session_absente";
  constructor(message = "Session Strapi absente : requête non envoyée") {
    super(message);
    this.name = "ErreurSessionAbsente";
  }
}

/** Requêtes autorisées SANS jeton (la connexion, forcément). */
const REQUETES_SANS_JETON = ["/api/auth/local"];

// Envoi automatique du jeton sur chaque requête Content API.
// Les requêtes sans jeton (ex: /api/auth/local) n'en reçoivent JAMAIS :
// Strapi rejette une demande de connexion déjà porteuse d'un jeton (403).
// SANS jeton sur les autres routes, la requête ne PART PAS (ErreurSessionAbsente) : pas de 403.
api.interceptors.request.use((config) => {
  const url = config.url ?? "";
  if (REQUETES_SANS_JETON.some((prefixe) => url.startsWith(prefixe))) {
    return config;
  }
  const jwt = getStrapiJwt();
  if (jwt) {
    config.headers.set("Authorization", `Bearer ${jwt}`);
    return config;
  }
  throw new ErreurSessionAbsente();
  // NEUTRALISATION TEMPORAIRE (preuve RED) : return config;
});

/**
 * Connexion à l'API Strapi (POST /api/auth/local).
 * Retourne un résultat distingué : succès avec JWT, échec d'authentification
 * (403/401), ou erreur réseau. L'appelant peut ainsi distinguer un refus
 * serveur d'une panne réseau, et éviter de masquer un échec d'authentification
 * par un repli en mode démo.
 */
export async function strapiLogin(
  identifier: string,
  password: string
): Promise<StrapiLoginResult> {
  try {
    const { data } = await api.post(
      "/api/auth/local",
      // Un espace copié avec l'email rend l'identifiant inconnu de Strapi
      // (400 « Invalid identifier or password »).
      { identifier: identifier.trim(), password },
      { timeout: 5000 }
    );
    if (data && data.jwt && data.user) {
      setStrapiSession(data.jwt, data.user);
      return { ok: true, jwt: data.jwt, user: data.user };
    }
    // Réponse HTTP 2xx mais absence de jeton : échec d'authentification.
    return { ok: false, code: 'auth_echec' };
  } catch (err: unknown) {
    if (axios.isAxiosError(err)) {
      // Strapi répond 400 « Invalid identifier or password » à une connexion
      // refusée (et 401/403 selon la configuration) : ce sont des échecs
      // d'authentification, pas des pannes réseau.
      if (
        err.response?.status === 400 ||
        err.response?.status === 401 ||
        err.response?.status === 403
      ) {
        return { ok: false, code: 'auth_echec', status: err.response.status };
      }
    }
    // Erreur réseau ou serveur injoignable : l'authentification n'a pas pu être évaluée.
    return { ok: false, code: 'reseau' };
  }
}

// ---------------------------------------------------------------------------
// Entrées / Sorties : lecture de l'API avec repli sur les données locales
// ---------------------------------------------------------------------------

const STATUTS_ENTREE_API: Record<string, StatutEntree> = {
  brouillon: "Brouillon",
  en_attente: "En attente",
  verifiee: "Vérifiée",
  validee: "Validée",
  rejetee: "Rejetée",
};

const STATUTS_SORTIE_API: Record<string, StatutSortie> = {
  demandee: "Demandée",
  en_preparation: "En préparation",
  validee: "Validée",
  sortie_effectuee: "Sortie effectuée",
  annulee: "Annulée",
};

interface StrapiEntity {
  id: number;
  documentId?: string;
  reference?: string | null;
  date_entree?: string | null;
  date_sortie?: string | null;
  numero_facture?: string | null;
  statut?: string | null;
  /** Circuit à 3 signatures d'une sortie. */
  magasinier_signed?: boolean | null;
  depositaire_signed?: boolean | null;
  logistique_signed?: boolean | null;
  signataire_magasinier?: string | null;
  signataire_depositaire?: string | null;
  signataire_logistique?: string | null;
  date_signature_magasinier?: string | null;
  date_signature_depositaire?: string | null;
  date_signature_logistique?: string | null;
  stock_impacte?: boolean | null;
  date_remise?: string | null;
  /** Date de remise posée par le module « Remise au détenteur »
   *  (`remises_detenteurs.date_remise`) ; `date_remise` n'est renseignée que
   *  par l'ancien circuit de remise. */
  remise_detenteur_date?: string | null;
  detenteur_nom?: string | null;
  detenteur_fonction?: string | null;
  /** Mandataire mandaté par le détenteur pour retirer le matériel (optionnel). */
  mandataire_nom?: string | null;
  responsable?: string | null;
  beneficiaire?: string | null;
  justificatif?: string | null;
  notes?: string | null;
  observations?: string | null;
  fournisseur?: { nom?: string | null } | null;
  direction?: { documentId?: string | null; nom_direction?: string | null } | null;
  service?: { nom_service?: string | null } | null;
  /** Pièces jointes d'un ordre de sortie (champ media `pieces_jointes`),
   *  peuplées uniquement si le client demande `populate[pieces_jointes]`. */
  pieces_jointes?: Array<{
    id?: number;
    name?: string | null;
    url?: string | null;
    mime?: string | null;
    size?: number | null;
  }> | null;
  /** Demandeur de l'entrée (relation `entrees.demandeur`, utilisateur Strapi). */
  demandeur?: {
    username?: string | null;
    email?: string | null;
    department?: string | null;
  } | null;
  demande?: {
    id?: number;
    demandeur?: { nom?: string | null; prenom?: string | null } | null;
  } | null;
  lignes?: Array<{
    id: number;
    documentId?: string | null;
    numero_ordre?: number | null;
    numero?: string | null;
    reference?: string | null;
    designation?: string | null;
    espece?: string | null;
    unite?: string | null;
    quantite?: number | null;
    valeur_unitaire?: number | null;
    montant?: number | null;
    nomenclature?: string | null;
    piece_justificative?: string | null;
    observations?: string | null;
    /** État constaté par le magasinier (signature 1). */
    etat?: string | null;
    /** N° logistique saisi à la signature 3 (texte tel que saisi). */
    numero_logistique?: string | null;
    /** Champ media `photos` de entree-ligne, peuplé seulement si le client
     *  demande `populate[...][photos]` (ou `*`). */
    photos?: Array<{ url?: string | null; documentId?: string | null }> | null;
    materiel?: {
      /** documentId de la fiche rattachée à la ligne (relation posée à la
       *  saisie après confirmation du rapprochement). */
      documentId?: string | null;
      designation?: string | null;
      /** Nomenclature de la fiche matériel (champ scalaire de la relation). */
      nomenclature?: string | null;
      /** Stock courant de la fiche — affiché au magasinier avant signature. */
      quantiteStock?: number | null;
      /** Stock courant en snake_case (réponse REST Strapi standard). */
      quantite_stock?: number | null;
      categorie?: { nom?: string | null } | null;
    } | null;
  }> | null;
}

/** Champs administratifs + signatures d'une entrée Strapi */
interface StrapiEntreeChamps {
  total?: number | null;
  numero_chapitre?: string | null;
  libelle_chapitre?: string | null;
  subdivision_chapitre?: string | null;
  numero_ordre_journal?: string | null;
  budget_general?: string | null;
  soa?: string | null;
  type_operation?: string | null;
  adresse_fournisseur?: string | null;
  date_facture?: string | null;
  bon_livraison?: string | null;
  date_bon_livraison?: string | null;
  motif_entree?: string | null;
  observations?: string | null;
  reference_marche?: string | null;
  piece_justificative?: string | null;
  declaration_nom?: string | null;
  declaration_fonction?: string | null;
  declaration_date?: string | null;
  depositaire_signed?: boolean;
  chef_service_1_signed?: boolean;
  chef_service_2_signed?: boolean;
  date_signature_depositaire?: string | null;
  date_signature_chef_service_1?: string | null;
  date_signature_chef_service_2?: string | null;
  signataire_depositaire?: string | null;
  signataire_chef_service_1?: string | null;
  signataire_chef_service_2?: string | null;
  affectation_depositaire?: string | null;
  affectation_chef_service_1?: string | null;
  affectation_chef_service_2?: string | null;
  qr_token?: string | null;
}

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

function mapEntree(row: StrapiEntity & StrapiEntreeChamps): EntreeRecord {
  const lignes = row.lignes ?? [];
  const materiels = Array.from(
    new Set(
      lignes
        .map((ligne) => ligne.materiel?.designation || ligne.designation)
        .filter((value): value is string => !!value)
    )
  );
  const categories = Array.from(
    new Set(
      lignes
        .map((ligne) => ligne.materiel?.categorie?.nom)
        .filter((value): value is string => !!value)
    )
  );

  const admin: EntreeAdmin = {
    ...ENTREE_ADMIN_VIDE,
    budgetGeneral: row.budget_general || "",
    typeOperation: (row.type_operation as EntreeAdmin["typeOperation"]) || "",
    adresseFournisseur: row.adresse_fournisseur || "",
    bonLivraison: row.bon_livraison || "",
    dateBonLivraison: row.date_bon_livraison || "",
    observations: row.observations || row.notes || "",
    referenceMarche: row.reference_marche || "",
    declarationNom: row.declaration_nom || "",
    declarationFonction: row.declaration_fonction || "",
    declarationDate: row.declaration_date || "",
  };

  const documents: DocumentRef[] = [];
  if (row.bon_livraison)
    documents.push({ nom: row.bon_livraison, type: "Bon de livraison" });
  if (row.reference_marche)
    documents.push({ nom: row.reference_marche, type: "Marché / convention" });

  const lignesMappees: EntreeLigne[] = lignes.map((l, i) => ({
    numeroOrdre: l.numero_ordre ?? i + 1,
    // Cible des photos + pièces déjà persistées : sans le documentId, le
    // client ne peut pas rattacher une photo à SA ligne via /api/upload.
    documentId: l.documentId || String(l.id),
    // `refId` de POST /api/upload = id NUMÉRIQUE de la ligne (cf. EntreeLigne.id).
    id: Number(l.id) || undefined,
    // URL normalisée (absolue) : le chemin relatif renvoyé par Strapi ne
    // s’affiche pas depuis l’application servie par un autre port que l’API.
    photos: (l.photos ?? [])
      .map((p) => urlMediaAffichable(p?.url))
      .filter((u): u is string => !!u),
    reference: l.reference || "",
    numero: l.numero || l.reference || "",
    designation: l.designation || l.materiel?.designation || "—",
    espece:
      l.espece ||
      l.materiel?.categorie?.nom ||
      libelleEspeceNomenclature(l.nomenclature || l.materiel?.nomenclature) ||
      "—",
    unite: l.unite || "unité",
    quantite: Number(l.quantite) || 0,
    prixUnitaire: Number(l.valeur_unitaire) || 0,
    montant: Number(l.montant) || 0,
    // Nomenclature : celle de la ligne d'entrée, sinon celle de la fiche
    // matériel rattachée (champ scalaire peuplé par /api/entrees).
    nomenclature: l.nomenclature || l.materiel?.nomenclature || "",
    pieceJustificative: l.piece_justificative || "",
    observation: l.observations || "",
    // Étape 2 du flux « Arrivée matériel » : contrôle magasinier persisté.
    etat: (l.etat as EntreeLigne["etat"]) ?? null,
    // Fiche matériel rattachée à la ligne : reprise du lien après rechargement
    // (l'écran ne re-propose pas un rapprochement déjà tranché).
    materielId: l.materiel?.documentId || undefined,
    materielDesignation: l.materiel?.designation || undefined,
  }));

  return {
    id: row.documentId || String(row.id),
    reference: row.reference || `ENT-${row.id}`,
    dateEntree: row.date_entree || today(),
    materiel: materiels.join(", ") || row.notes || "—",
    categorie: categories.join(", ") || "—",
    quantite: lignes.reduce(
      (sum, ligne) => sum + (Number(ligne.quantite) || 0),
      0
    ),
    fournisseur: row.fournisseur?.nom || "—",
    numeroFacture: row.numero_facture || "—",
    direction: row.direction?.nom_direction || "—",
    service: row.service?.nom_service || "—",
    statut: STATUTS_ENTREE_API[row.statut || ""] || "En attente",
    responsable: row.responsable || "—",
    // Demandeur de l'entrée : nom d'utilisateur en base, sinon e-mail, sinon
    // le responsable saisi à la création.
    demandeur:
      row.demandeur?.username ||
      row.demandeur?.email ||
      row.responsable ||
      "—",
    documents,
    signatures: {
      depositaire: row.depositaire_signed ? row.date_signature_depositaire || today() : undefined,
      chefService1: row.chef_service_1_signed
        ? row.date_signature_chef_service_1 || today()
        : undefined,
      chefService2: row.chef_service_2_signed
        ? row.date_signature_chef_service_2 || today()
        : undefined,
    },
    signataires: {
      depositaire: row.signataire_depositaire || undefined,
      chefService1: row.signataire_chef_service_1 || undefined,
      chefService2: row.signataire_chef_service_2 || undefined,
    },
    affectations: {
      depositaire: row.affectation_depositaire || undefined,
      chefService1: row.affectation_chef_service_1 || undefined,
      chefService2: row.affectation_chef_service_2 || undefined,
    },
    qrToken: row.qr_token || undefined,
    total: row.total ?? undefined,
    admin,
    lignes: lignesMappees,
    statutServeur: row.statut || undefined,
    rejetee: row.statut === "rejetee",
  };
}

function mapSortie(row: StrapiEntity): SortieRecord {
  const lignes = row.lignes ?? [];

  // Extraire les détenteurs depuis la demande d'origine (demande.lignes.detenteur)
  const demandeLignes = row.demande?.lignes ?? [];
  const detenteurParMateriel = new Map<string, string>();
  for (const dl of demandeLignes) {
    const designation = dl.designation?.trim();
    const detenteur = dl.detenteur?.trim();
    if (designation && detenteur) {
      detenteurParMateriel.set(designation.toLowerCase(), detenteur);
    }
  }

  const materiels = Array.from(
    new Set(
      lignes
        .map((ligne) => ligne.materiel?.designation)
        .filter((value): value is string => !!value)
    )
  );
  const categories = Array.from(
    new Set(
      lignes
        .map((ligne) => ligne.materiel?.categorie?.nom)
        .filter((value): value is string => !!value)
    )
  );
  const demandeurRelation = row.demande?.demandeur
    ? [row.demande.demandeur.prenom, row.demande.demandeur.nom]
        .filter(Boolean)
        .join(" ")
        .trim()
    : "";
  // Fallback sur le nom dénormalisé de la demande (toujours présent quand le
  // demandeur est connu), pour afficher/grouper même si la relation user n'est
  // pas peuplée dans la réponse.
  const demandeur =
    demandeurRelation ||
    (typeof row.demande?.demandeur_nom === "string"
      ? row.demande.demandeur_nom.trim()
      : "") ||
    undefined;

  return {
    id: row.documentId || String(row.id),
    reference: row.reference || "—",
    dateSortie: row.date_sortie || today(),
    materiel: materiels.join(", ") || row.observations || "—",
    categorie: categories.join(", ") || "—",
    quantite: lignes.reduce(
      (sum, ligne) => sum + (Number(ligne.quantite) || 0),
      0
    ),
    serviceDemandeur: row.service?.nom_service || "—",
    direction: row.direction?.nom_direction || "—",
    directionId: row.direction?.documentId || undefined,
    demandeId: row.demande?.id,
    demandeReference: row.demande?.reference || undefined,
    demandeur,
    // Bénéficiaire : saisi à la création ; à défaut, la base porte le détenteur
    // nommé lors de la remise, sinon le demandeur de la demande liée.
    beneficiaire: row.beneficiaire || row.detenteur_nom || demandeur || "—",
    // Responsable : champ de l'ordre, sinon le validateur de la demande liée.
    responsable: row.responsable || row.demande?.valide_par || "—",
    statut: STATUTS_SORTIE_API[row.statut || ""] || "Demandée",
    // Circuit à 3 signatures : ces drapeaux n'étaient jamais mappés, la carte
    // affichait donc toujours « ○ » (jamais de ✓) quel que soit l'état réel.
    magasinier_signed: row.magasinier_signed === true,
    depositaire_signed: row.depositaire_signed === true,
    logistique_signed: row.logistique_signed === true,
    // Signataires et dates posés SEULS par le serveur (affichage du panneau
    // d'autorisation et de l'onglet « Autorisées »).
    signataireMagasinier: row.signataire_magasinier || undefined,
    signataireDepositaire: row.signataire_depositaire || undefined,
    signataireLogistique: row.signataire_logistique || undefined,
    dateSignatureMagasinier: row.date_signature_magasinier || undefined,
    dateSignatureDepositaire: row.date_signature_depositaire || undefined,
    dateSignatureLogistique: row.date_signature_logistique || undefined,
    dateRemise:
      row.date_remise || row.remise_detenteur_date || undefined,
    // Détenteur : la remise (`sorties`) fait foi ; à défaut, la demande
    // d'origine (détenteur déclaré, sinon détenteur de la ligne matériel), et
    // enfin le demandeur. Sans ces relais, le garde-réception du bon de sortie
    // sortait avec « Nom : — » alors que la base sait qui reçoit le matériel.
    detenteurNom:
      row.detenteur_nom ||
      row.demande?.detenteur_nom ||
      // Détenteur déclaré sur la ligne de demande correspondant au matériel.
      lignes
        .map((l) =>
          detenteurParMateriel.get(
            (l.designation || l.materiel?.designation || "").toLowerCase()
          )
        )
        .find((d) => !!d) ||
      demandeur ||
      undefined,
    detenteurFonction:
      row.detenteur_fonction ||
      row.demande?.detenteur_fonction ||
      undefined,
    mandataireNom: row.mandataire_nom || undefined,
    stockImpacte: row.stock_impacte === true,
    justificatif: row.justificatif || "—",
    observations: row.observations || undefined,
    // Dossier de sortie : pièces jointes (PDF, images) rattachées à l'ordre.
    // Les URL sont normalisées (absolues) et un fichier sans URL est ignoré :
    // jamais de lien mort dans le panneau « Dossier ».
    piecesJointes: (row.pieces_jointes ?? [])
      .map((f) => ({
        id: f.id,
        nom: f.name || `Pièce jointe ${f.id ?? ""}`.trim(),
        url: urlMediaAffichable(f.url),
        mime: f.mime || undefined,
        taille: typeof f.size === "number" ? f.size : undefined,
      }))
      .filter((p) => !!p.url),
    // id NUMÉRIQUE Strapi : `refId` attendu par POST /api/upload pour
    // rattacher une pièce jointe au champ media `pieces_jointes`.
    idNumerique: Number(row.id) || undefined,
    documents: row.justificatif
      ? [{ nom: row.justificatif, type: "Justificatif de sortie" }]
      : [],
    // Lignes peuplées (fetchAllSortiesOrThrow) — nécessaires au panneau de
    // vérification du magasinier (désignation, quantité demandée, stock).
    // Les relevés légers ne peuplent pas : champ laissé absent.
    ...(lignes.length > 0
      ? {
          lignes: lignes.map((ligne) => ({
            documentId: ligne.documentId || String(ligne.id),
            designation:
              ligne.designation ||
              ligne.materiel?.designation ||
              `Ligne ${ligne.numero_ordre ?? ligne.id}`,
            quantite: Number(ligne.quantite) || 0,
            // Détenteur déclaré sur la demande d'origine : sert de
            // « Responsable » dans le détail des réceptions.
            detenteur: detenteurParMateriel.get(
              (
                ligne.designation ||
                ligne.materiel?.designation ||
                ""
              ).toLowerCase()
            ),
            // Relevés de la signature 1 et valorisation (lecture seule).
            etat: ligne.etat ?? null,
            observations: ligne.observations ?? null,
            valeurUnitaire:
              ligne.valeur_unitaire != null
                ? Number(ligne.valeur_unitaire) || 0
                : undefined,
            montant:
              ligne.montant != null ? Number(ligne.montant) || 0 : undefined,
            numeroLogistique: ligne.numero_logistique ?? null,
            ...(ligne.materiel?.documentId || ligne.materiel?.designation
              ? {
                  materiel: {
                    documentId: ligne.materiel?.documentId || undefined,
                    designation: ligne.materiel?.designation || undefined,
                    // Strapi renvoie quantite_stock (snake_case) ; quantiteStock
                    // est conservé pour les réponses déjà camelCase.
                    quantiteStock:
                      (ligne.materiel as any)?.quantite_stock ??
                      ligne.materiel?.quantiteStock ??
                      undefined,
                    // Nomenclature de la fiche matériel (champ scalaire de la
                    // relation) : affichée dans le bon de sortie si elle existe.
                    nomenclature: ligne.materiel?.nomenclature ?? null,
                  },
                }
              : {}),
          })),
        }
      : {}),
  };
}

/** Nature de l'échec d'un appel authentifié. Distinguer les cas évite d'afficher
 *  un « serveur injoignable » faux : sur /api/entrees, une absence de jeton
 *  renvoie 403 (et non 401), exactement comme un rôle non habilité — seul un
 *  diagnostic explicite permet de dire lequel des deux est en cause. */
export type EchecApi =
  /** Backend arrêté, injoignable ou délai dépassé. */
  | "reseau"
  /** Aucun jeton Strapi dans le navigateur (connexion de secours hors ligne :
   *  le compte de démonstration local n'existe pas côté serveur). */
  | "session_absente"
  /** 401 : jeton invalide ou expiré → il faut se reconnecter. */
  | "session_expiree"
  /** 403 : jeton présent mais rôle sans la permission demandée. */
  | "acces_refuse";

/** Traduit une erreur axios en cause exploitable par l'appelant. */
export function classerEchecApi(err: unknown): EchecApi {
  // Requête arrêtée AVANT le réseau faute de jeton (intercepteur de
  // requête) : c'est une session absente, pas une panne ni un refus d'accès.
  if (err instanceof ErreurSessionAbsente) return "session_absente";
  if (axios.isAxiosError(err)) {
    if (err.response?.status === 401) return "session_expiree";
    if (err.response?.status === 403) return "acces_refuse";
  }
  return "reseau";
}

/**
 * Charge les entrées depuis Strapi (/api/entrees) en distinguant les causes
 * d'échec. Les appelants qui ne discriminent pas utilisent `fetchEntrees`.
 */
export async function fetchEntreesDetail(): Promise<
  { ok: true; entrees: EntreeRecord[] } | { ok: false; echec: EchecApi }
> {
  try {
    const { data } = await api.get("/api/entrees", {
      timeout: 5000,
      params: {
        sort: "date_entree:desc",
        "pagination[pageSize]": 100,
        populate: {
          fournisseur: true,
          direction: true,
          service: true,
          // Demandeur de l'entrée (base Arrivée Matériel) : colonne du
          // mini-journal admin.
          demandeur: true,
          lignes: {
            // `photos` : champ media des lignes — sans lui, les pièces jointes
            // par le magasinier disparaissent de l'écran après rechargement.
            populate: {
              materiel: { populate: ["categorie"] },
              photos: true,
            },
          },
        },
      },
    });

    const rows: StrapiEntity[] = data?.data ?? [];
    return { ok: true, entrees: rows.map(mapEntree) };
  } catch (e) {
    // 403 sans jeton : le serveur n'a reçu aucun credential — c'est la session
    // qui manque, pas un droit manquant. Jeton présent + 403 = rôle non
    // habilité (le demandeur, par exemple, ne lit pas les entrées).
    if (!getStrapiJwt() && classerEchecApi(e) === "acces_refuse") {
      return { ok: false, echec: "session_absente" };
    }
    return { ok: false, echec: classerEchecApi(e) };
  }
}

/**
 * Charge les entrées depuis Strapi (/api/entrees).
 * Retourne `null` si le backend est injoignable ou en erreur, et `[]` s'il
 * répond sans donnée : l'appelant retombe alors sur les données locales.
 */
export async function fetchEntrees(): Promise<EntreeRecord[] | null> {
  const resultat = await fetchEntreesDetail();
  return resultat.ok ? resultat.entrees : null;
}

/**
 * Relit UNE entrée depuis Strapi par son documentId.
 *
 * Les documents PDF/Excel ne doivent jamais être générés à partir d'une copie
 * de liste potentiellement ancienne : cet appel garantit que les champs
 * administratifs, les lignes et les signatures imprimés viennent de la base.
 */
export async function fetchEntreeParId(
  documentId: string
): Promise<EntreeRecord> {
  const { data } = await api.get(`/api/entrees/${documentId}`, {
    timeout: 5000,
    params: {
      populate: {
        fournisseur: true,
        direction: true,
        service: true,
        demandeur: true,
        lignes: {
          populate: {
            materiel: { populate: ["categorie"] },
            photos: true,
          },
        },
      },
    },
  });
  return mapEntree(data.data);
}

// ---------------------------------------------------------------------------
// Entrées : création, signature, rejet (validation à 3 signatures)
// ---------------------------------------------------------------------------

export interface NouvelleEntreePayload {
  reference?: string;
  date_entree: string;
  fournisseur_id?: string;
  direction_id?: string;
  service_id?: string;
  responsable?: string;
  notes?: string;
  /** true = enregistrement partiel (statut « Brouillon ») */
  brouillon?: boolean;
  /** false = le serveur dérive affectation_depositaire depuis l'utilisateur
   *  connecté et ne réclame pas les 3 affectations (flux « Arrivée matériel »).
   *  Absent/true = validation stricte des 3 affectations (flux historique). */
  exigerAffectations?: boolean;
  affectation_depositaire?: string;
  affectation_chef_service_1?: string;
  affectation_chef_service_2?: string;
  lignes: Array<{
    numero_ordre?: number;
    numero?: string;
    designation: string;
    reference?: string;
    espece?: string;
    unite?: string;
    quantite: number;
    valeur_unitaire: number;
    nomenclature?: string;
    piece_justificative?: string;
    observations?: string;
    materiel_id?: string;
  }>;
  budget_general?: string;
  type_operation?: string;
  adresse_fournisseur?: string;
  bon_livraison?: string;
  date_bon_livraison?: string;
  observations?: string;
  reference_marche?: string;
  declaration_nom?: string;
  declaration_fonction?: string;
  declaration_date?: string;
}


/** Création complète d'une entrée (entête administrative + lignes). */
export async function creerEntree(payload: NouvelleEntreePayload): Promise<EntreeRecord> {
  const { data } = await api.post("/api/entrees/create-complete", { data: payload });
  return mapEntree(data.data);
}

/** Payload de POST /api/sorties/create-complete (entête + lignes).
 *  Les valeurs vides sont écartées côté client par `construirePayloadSortie` ;
 *  le serveur reste l'autorité pour le prix et le montant final. */
export interface NouvelleSortiePayload {
  date_sortie: string;
  justificatif: string;
  /** Non envoyé en entête (spécification) — le champ est volontairement absent. */
  observations?: undefined;
  direction_id?: string;
  service_id?: string;
  beneficiaire?: string;
  demande_id?: string;
  lignes: Array<{
    /** documentId de la fiche matériel — nom exact attendu par le serveur
     *  (`materiel_id`) : le serveur ignore tout autre libellé et retomberait
     *  sur la résolution par texte, qui exige une désignation identique. */
    materiel_id?: string;
    designation?: string;
    quantite: number;
    observations?: string;
  }>;
}

/** Contrôle physique d'une ligne de sortie, groupé à la signature magasinier
 *  (voir lib/sortieControle.ts → construirePayloadSignatureSortie). */
export interface ControleSortieLignePayload {
  /** documentId de la ligne de sortie contrôlée. */
  ligne: string;
  etat: "neuf" | "bon" | "moyen" | "defaillant";
  observations?: string;
}

/** Création complète d'une sortie (entête + lignes). */
export async function creerSortie(payload: NouvelleSortiePayload): Promise<SortieRecord> {
  const { data } = await api.post("/api/sorties/create-complete", { data: payload });
  return mapSortie(data.data);
}

/** Signature d'une sortie (rôle contrôlé côté serveur).
 *  Étape 3 (logistique) : seuls le rôle et, si non vides, les N° logistiques
 *  par ligne sont envoyés — jamais de statut, date, signataire ni stock. */
export async function signerSortie(
  documentId: string,
  role: 'magasinier' | 'depositaire' | 'logistique',
  controles?: ControleSortieLignePayload[],
  numerosLogistiques?: Array<{ ligne: string; numero_logistique: string }>
): Promise<SortieRecord> {
  const data: Record<string, unknown> = { role };
  if (controles && controles.length > 0) data.controles = controles;
  if (numerosLogistiques && numerosLogistiques.length > 0) {
    data.numeros_logistiques = numerosLogistiques;
  }
  // Transaction serveur (validation + débit de stock) : délai généreux, la
  // valeur par défaut de l'instance (8 s) tronquerait la requête.
  const { data: reponse } = await api.post(
    `/api/sorties/${documentId}/sign`,
    { data },
    { timeout: 30000 }
  );
  return mapSortie(reponse.data);
}

/** Rejet d'une sortie par un responsable habilité. */
export async function rejeterSortie(documentId: string, motif: string): Promise<SortieRecord> {
  const { data } = await api.post(`/api/sorties/${documentId}/reject`, {
    data: { motif },
  });
  return mapSortie(data.data);
}

/**
 * Payload de la remise — QUATRE champs, jamais un statut, jamais le stock.
 * Le serveur refuse tout le reste de toute façon ; l'envoyer ne serait
 * qu'une occasion de dévier du contrat.
 */
export interface PayloadRemise {
  mandataire_nom?: string;
  date_remise: string;
}

/**
 * Enregistre la remise du matériel au détenteur.
 * POST /api/sorties/:documentId/remise — rôle magasinier ou dépositaire
 * comptable, sortie obligatoirement validée.
 *
 * Le stock n'est PAS touché ici : il a déjà été débité à la validation
 * logistique. La remise ne fait qu'enregistrer qui a reçu le matériel
 * (et, le cas échéant, le mandataire), et quand.
 */
export async function remettreSortie(
  documentId: string,
  payload: PayloadRemise
): Promise<SortieRecord> {
  // Transaction serveur : délai généreux, la valeur par défaut de
  // l'instance (8 s) tronquerait la requête.
  const { data: reponse } = await api.post(
    `/api/sorties/${documentId}/remise`,
    { data: payload },
    { timeout: 30000 }
  );
  return mapSortie(reponse.data);
}

/**
 * Recharge une sortie depuis le serveur : sert à conclure sur l'ÉTAT RÉEL
 * quand l'envoi d'une remise est INCERTAIN (délai dépassé, coupure).
 *
 * Aucune relance automatique de l'ENVOI : seule la LECTURE est rejouée.
 * Renvoie `null` si l'ordre est introuvable ; lève si le serveur est
 * injoignable (état alors toujours inconnu).
 */
/**
 * Une entrée outbox retournée par GET /api/notification-outbox/notifications.
 */
export interface NotificationOutbox {
  id: number;
  eventType?: string;
  recipientId?: number;
  recipientRole?: string;
  payload?: Record<string, unknown>;
  status?: string;
  createdAt?: string;
}

/**
 * Récupère les notifications outbox de l'utilisateur connecté.
 * GET /api/notification-outbox/notifications — filtrées par recipientId.
 * Retourne la liste (tous statuts confondus, y compris celles manquées en
 * temps réel) ou `null` en cas d'échec/réseau ; ne lève jamais d'exception.
 */
export async function fetchNotificationsOutbox(): Promise<NotificationOutbox[] | null> {
  try {
    const { data } = await api.get("/api/notification-outbox/notifications", {
      timeout: 5000,
    });
    return data?.data ?? []
  } catch {
    return null
  }
}

export async function rechargerSortie(documentId: string): Promise<SortieRecord | null> {
  const sorties = await fetchAllSortiesOrThrow();
  return sorties.find((sortie) => sortie.id === documentId) ?? null;
}

/**
 * Signature dépositaire (étape 2/3 du circuit de sortie).
 * Appelait auparavant `/prepare` (route inexistante) — redirigé vers
 * `/sign` avec `role: 'depositaire'`. Le backend ignore `controles` pour
 * le dépositaire ; il n'est conservé en signature que pour compatibilité.
 */
export async function preparerSortie(documentId: string, _controles: ControleSortieLignePayload[]): Promise<SortieRecord> {
  const { data } = await api.post(`/api/sorties/${documentId}/sign`, {
    data: { role: 'depositaire' },
  });
  return mapSortie(data.data);
}

/** Détail du contrôle physique d'une ligne, envoyé groupé avec la signature
 *  chef_service_1 par le flux « Arrivée matériel » (MaterialEntry étape 2). */
export interface ControleLignePayload {
  /** Numéro d'ordre de la ligne dans l'entrée (1-based). */
  numero_ordre: number;
  etat: "neuf" | "bon" | "moyen" | "defaillant";
  /** Motif de réserve / remarque — repris dans observations de entree-ligne. */
  observations?: string;
}

/**
 * Pose une signature (rôle contrôlé côté serveur).
 * `controles` : optionnel — groupé à la signature chef_service_1 par le flux
 * « Arrivée matériel ». Sans ce paramètre, comportement historique inchangé
 * (MovementDetailModal / circuit EntriesPage-NewEntryPage).
 */
export async function signerEntree(
  documentId: string,
  role: "depositaire" | "chef_service_1" | "chef_service_2",
  controles?: ControleLignePayload[]
): Promise<EntreeRecord> {
  const { data } = await api.post(`/api/entrees/${documentId}/sign`, {
    data: { role, ...(controles ? { controles } : {}) },
  });
  return mapEntree(data.data);
}

/** Article livré saisi par le magasinier quand la pièce n'a aucune ligne. */
export interface LigneEntreeAjoutPayload {
  designation: string;
  quantite: number;
  valeur_unitaire: number;
  unite?: string;
  nomenclature?: string;
}

/**
 * Ajoute les articles d'une entrée qui n'en a AUCUN (pièce reçue sans saisie
 * préalable). Le serveur refuse toute entrée déjà pourvue : cet appel ne sert
 * qu'à rendre une pièce vide contrôlable, jamais à modifier des lignes
 * existantes.
 */
export async function ajouterLignesEntree(
  documentId: string,
  lignes: LigneEntreeAjoutPayload[]
): Promise<EntreeRecord> {
  const { data } = await api.post(`/api/entrees/${documentId}/lignes`, {
    data: { lignes },
  });
  return mapEntree(data.data);
}

/**
 * Photos d'une ligne d'entrée — envoi via le plugin d'upload NATIF de Strapi
 * (POST /api/upload), jamais via un endpoint maison : le mécanisme de
 * rattachement d'un média à un champ `ref/refId/field` est celui de Strapi.
 *
 * Les fichiers arrivent déjà compressés côté client (PhotoCapture,
 * compressImageFile) : ils sont renvoyés tels quels, sans recompression.
 */
export const LIGNE_ENTREE_UID = "api::entree-ligne.entree-ligne";

/** UID du content-type « fiche matériel » : cible du champ media `photos`
 *  ajouté sur `material` (photo de référence, même mécanisme que les photos
 *  de contrôle des lignes d'entrée). */
export const MATERIAL_UID = "api::material.material";

/** Convertit une Data URL (JPEG déjà compressé) en File, pour l'envoi
 *  multipart. Les Data URLs ne sont jamais stockées côté serveur. */
export function dataUrlVersFile(dataUrl: string, nomFichier: string): File | null {
  const virgule = dataUrl.indexOf(",");
  if (virgule < 0) return null;
  const entete = dataUrl.slice(0, virgule);
  const base64 = dataUrl.slice(virgule + 1);
  if (!entete.startsWith("data:")) return null;
  const type = entete.slice(5).split(";")[0] || "image/jpeg";
  try {
    const binaire = atob(base64);
    const octets = new Uint8Array(binaire.length);
    for (let i = 0; i < binaire.length; i += 1) octets[i] = binaire.charCodeAt(i);
    return new File([octets], nomFichier, { type });
  } catch {
    return null;
  }
}

/**
 * Envoi générique de photos vers le plugin d'upload NATIF de Strapi.
 *
 * Un seul mécanisme pour toutes les photos de l'application : lignes d'entrée
 * (`api::entree-ligne.entree-ligne`) et fiches matériel
 * (`api::material.material`) passent par POST /api/upload avec
 * `ref` / `refId` / `field` — AUCUNE logique d'upload n'est recodée.
 *
 * `refId` doit être l'id NUMÉRIQUE de l'enregistrement : le plugin rattache le
 * fichier via la table morph `files_related_mph.related_id`, comparée à la
 * clé primaire. Un documentId y est stocké sans jamais être relu (populate vide).
 */
async function envoyerPhotosVers(
  uid: string,
  champ: string,
  refId: string | number,
  dataUrls: string[],
  nomBase: string
): Promise<string[]> {
  const fichiers = dataUrls
    .map((dataUrl, i) => dataUrlVersFile(dataUrl, `${nomBase}-${i + 1}.jpg`))
    .filter((f): f is File => f !== null);
  if (fichiers.length === 0) return [];

  const forme = new FormData();
  for (const fichier of fichiers) forme.append("files", fichier);
  forme.append("ref", uid);
  forme.append("refId", String(refId));
  forme.append("field", champ);

  // multipart : ne PAS fixer Content-Type (axios ajoute la boundary).
  const { data } = await api.post("/api/upload", forme, {
    timeout: 20000,
  });
  const fichiersRetournes: Array<{ url?: string }> = Array.isArray(data)
    ? data
    : Array.isArray(data?.files)
    ? data.files
    : [];
  return fichiersRetournes
    .map((f) => f?.url)
    .filter((u): u is string => !!u);
}

/**
 * Envoie les photos d UNE ligne d'entrée et renvoie les URL persistées.
 * Le serveur rattache chaque fichier au champ media `photos` de la ligne visée.
 *
 * `ligneRefId` = `refId` attendu par le plugin upload : l'id NUMÉRIQUE de la
 * ligne (`EntreeLigne.id`). Passer le documentId écrit bien le fichier sur le
 * disque mais ne le rattache jamais à la ligne (populate `photos` vide).
 */
export async function uploadPhotosLigne(
  ligneRefId: string | number,
  dataUrls: string[]
): Promise<string[]> {
  return envoyerPhotosVers(
    LIGNE_ENTREE_UID,
    "photos",
    ligneRefId,
    dataUrls,
    `ligne-${ligneRefId}`
  );
}

/**
 * Photo de RÉFÉRENCE d'une fiche matériel (champ media `photos` de `material`).
 * Même endpoint, même forme multipart que les photos de contrôle — seul le
 * `ref` change. `materielRefId` est l'id NUMÉRIQUE de la fiche.
 */
export async function uploadPhotosMateriel(
  materielRefId: string | number,
  dataUrls: string[]
): Promise<string[]> {
  return envoyerPhotosVers(
    MATERIAL_UID,
    "photos",
    materielRefId,
    dataUrls,
    `materiel-${materielRefId}`
  );
}

/** UID du content-type « sortie » : cible du champ media `pieces_jointes`. */
export const SORTIE_UID = "api::sortie.sortie";

/**
 * Pièces jointes d'un ordre de sortie (PDF, images) — même plugin d'upload
 * NATIF de Strapi que les photos : `ref`/`refId`/`field`, aucune route maison.
 * `sortieRefId` = id NUMÉRIQUE de la sortie (`SortieRecord.idNumerique`).
 */
export async function uploadPiecesJointesSortie(
  sortieRefId: string | number,
  fichiers: File[]
): Promise<PieceJointeSortie[]> {
  if (!sortieRefId || fichiers.length === 0) return [];

  const forme = new FormData();
  for (const fichier of fichiers) forme.append("files", fichier);
  forme.append("ref", SORTIE_UID);
  forme.append("refId", String(sortieRefId));
  forme.append("field", "pieces_jointes");

  // multipart : ne PAS fixer Content-Type (axios ajoute la boundary).
  const { data } = await api.post("/api/upload", forme, { timeout: 30000 });
  const retournes: Array<{
    id?: number;
    name?: string;
    url?: string;
    mime?: string;
    size?: number;
  }> = Array.isArray(data) ? data : Array.isArray(data?.files) ? data.files : [];
  return retournes
    .map((f) => ({
      id: f?.id,
      nom: f?.name || `Pièce jointe ${f?.id ?? ""}`.trim(),
      url: urlMediaAffichable(f?.url),
      mime: f?.mime || undefined,
      taille: typeof f?.size === "number" ? f.size : undefined,
    }))
    .filter((p) => !!p.url);
}

/**
 * Création d'une fiche matériel depuis la saisie d'une entrée.
 *
 * Appelé UNIQUEMENT quand l'utilisateur a déclaré « c'est un nouvel article »
 * (aucune création silencieuse) : la ligne d'entrée est alors rattachée à la
 * fiche créée au lieu de rester en désignation libre.
 */
export async function creerMateriel(payload: {
  designation: string;
  nomenclature?: string;
  valeur_unitaire?: number;
  /** Rattachement organisationnel optionnel de la fiche. */
  direction?: string;
  service?: string;
  localisation?: string;
}): Promise<MaterialOption> {
  const { data } = await api.post("/api/materials", { data: payload });
  return mapMateriel(data?.data ?? {});
}

/** Rejet d'une entrée par un responsable habilité. */
export async function rejeterEntree(documentId: string): Promise<EntreeRecord> {
  const { data } = await api.post(`/api/entrees/${documentId}/reject`);
  return mapEntree(data.data);
}

// ---------------------------------------------------------------------------
// TRANSFERTS — content-type `transfert` côté serveur
//
// Le serveur est la source de vérité : référence TRF-AAAA-NNN et QR/trf token
// générés côté serveur, lecture de la liste, signatures (3 validations :
// Responsable du transfert, Dépositaire, Logistique — 4 pour les anciens
// enregistrements). Les transferts historiques restés dans le localStorage
// sont fusionnés à la lecture par les écrans (fusionnerTransferts).
// ---------------------------------------------------------------------------

/** Clé métier → champ de signature porté par le schéma serveur. */
const CLE_VERS_SIGNATURE: Record<TransfertCleValidation, string> = {
  responsableTransfert: "responsable_transfert",
  depositaire: "depositaire",
  logistique: "logistique",
  chefService1: "chef_service_1",
  chefService2: "chef_service_2",
};

/** Ligne renvoyée par /api/transferts (champs snake_case du schéma). */
interface RowTransfert {
  documentId?: string;
  id?: number;
  reference?: string;
  date?: string;
  qr_token?: string;
  direction?: string | null;
  direction_destinataire?: string | null;
  service_source?: string | null;
  service_destinataire?: string | null;
  materiel?: string | null;
  materiel_reference?: string | null;
  nomenclature?: string | null;
  valeur_unitaire?: number | string | null;
  quantite?: number | null;
  motif?: string | null;
  observation?: string | null;
  createur?: string | null;
  createur_email?: string | null;
  responsable_transfert?: string | null;
  depositaire?: string | null;
  logistique?: string | null;
  chef_service_1?: string | null;
  chef_service_2?: string | null;
  responsable_transfert_signed?: boolean;
  depositaire_signed?: boolean;
  logistique_signed?: boolean;
  chef_service_1_signed?: boolean;
  chef_service_2_signed?: boolean;
  date_signature_responsable_transfert?: string | null;
  date_signature_depositaire?: string | null;
  date_signature_logistique?: string | null;
  date_signature_chef_service_1?: string | null;
  date_signature_chef_service_2?: string | null;
  signataire_responsable_transfert?: string | null;
  signataire_depositaire?: string | null;
  signataire_logistique?: string | null;
  signataire_chef_service_1?: string | null;
  signataire_chef_service_2?: string | null;
  statut?: string | null;
  historique?: Array<{ date?: string; libelle?: string }> | null;
}

/** Un enregistrement venu du serveur porte un documentId (≠ sa référence :
 *  les traces locales utilisent la référence comme identifiant). */
export function estTransfertServeur(a: TransfertRecord): boolean {
  return !!a.id && a.id !== a.reference;
}

/** Ligne serveur → TransfertRecord (format attendu par tous les écrans). */
export function mapTransfert(row: RowTransfert): TransfertRecord {
  const validations: TransfertRecord["validations"] = {};
  const lireValidation = (
    cle: TransfertCleValidation,
    champSignature: string,
    champDate: string,
    champSignataire: string
  ) => {
    if (row[champSignature] !== true) return; // jamais de validation fantôme
    const date =
      row[champDate] ||
      `${row.date || new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;
    validations[cle] = { date, signataire: row[champSignataire] || "—" };
  };
  lireValidation(
    "responsableTransfert",
    "responsable_transfert_signed",
    "date_signature_responsable_transfert",
    "signataire_responsable_transfert"
  );
  lireValidation(
    "depositaire",
    "depositaire_signed",
    "date_signature_depositaire",
    "signataire_depositaire"
  );
  lireValidation(
    "logistique",
    "logistique_signed",
    "date_signature_logistique",
    "signataire_logistique"
  );
  lireValidation(
    "chefService1",
    "chef_service_1_signed",
    "date_signature_chef_service_1",
    "signataire_chef_service_1"
  );
  lireValidation(
    "chefService2",
    "chef_service_2_signed",
    "date_signature_chef_service_2",
    "signataire_chef_service_2"
  );

  return {
    // `id` ≠ `reference` : marqueur utilisé par estTransfertServeur().
    id: row.documentId || String(row.id || row.reference || ""),
    reference: row.reference || "—",
    qrToken: row.qr_token || row.reference || "",
    date: row.date || new Date().toISOString().slice(0, 10),
    direction: row.direction || "",
    directionDestinataire: row.direction_destinataire || "",
    serviceSource: row.service_source || "",
    serviceDestinataire: row.service_destinataire || "",
    materiel: row.materiel || "—",
    materielReference: row.materiel_reference || "—",
    nomenclature: row.nomenclature || "",
    valeurUnitaire: Number(row.valeur_unitaire) || 0,
    quantite: Number(row.quantite) || 1,
    motif: row.motif || "",
    observation: row.observation || "",
    createur: row.createur || "—",
    createurEmail: row.createur_email || "",
    responsables: {
      responsableTransfert: row.responsable_transfert || "",
      depositaire: row.depositaire || "",
      ...(row.logistique ? { logistique: row.logistique } : {}),
      // Présence d'un chef de service = ancien circuit à 4 validations
      // (cf. clesAttendues) : on ne les déclare que s'ils existent vraiment.
      ...(row.chef_service_1 ? { chefService1: row.chef_service_1 } : {}),
      ...(row.chef_service_2 ? { chefService2: row.chef_service_2 } : {}),
    },
    validations,
    statut: row.statut === "validee" ? "Validée" : "En attente",
    historique: (row.historique || []).map((h) => ({
      date: h.date || row.date || "",
      libelle: h.libelle || "",
    })),
  };
}

/**
 * Liste des transferts en base (GET /api/transferts, lecture publique).
 * Retourne un tableau vide si le serveur est injoignable : l'appelant fusionne
 * alors avec les traces locales, sans casser l'écran.
 */
export async function fetchTransferts(): Promise<TransfertRecord[]> {
  try {
    const { data } = await api.get("/api/transferts", {
      timeout: 6000,
      params: { sort: "date:desc", "pagination[pageSize]": 200 },
    });
    const rows: RowTransfert[] = data?.data ?? [];
    return rows.map(mapTransfert);
  } catch {
    return [];
  }
}

/** Création d'un transfert (POST /api/transferts/create-complete).
 *  La référence TRF-AAAA-NNN et le QR token sont générés par le serveur. */
export async function creerTransfertServeur(
  input: NouveauTransfert
): Promise<TransfertRecord> {
  const { data } = await api.post("/api/transferts/create-complete", {
    data: {
      direction: input.direction,
      direction_destinataire: input.directionDestinataire || "",
      service_source: input.serviceSource,
      ...(input.serviceDestinataire
        ? { service_destinataire: input.serviceDestinataire }
        : {}),
      materiel: input.materiel,
      materiel_reference: input.materielReference || "",
      nomenclature: input.nomenclature || "",
      valeur_unitaire: input.valeurUnitaire || 0,
      quantite: input.quantite,
      motif: input.motif,
      observation: input.observation || "",
      responsable_transfert: input.responsables.responsableTransfert,
      depositaire: input.responsables.depositaire,
      logistique: input.responsables.logistique || "",
      createur: input.createur,
      createur_email: input.createurEmail,
    },
  });
  return mapTransfert(data?.data ?? {});
}

/**
 * Pose une validation sur un transfert stocké en base
 * (POST /api/transferts/:documentId/sign).
 * Le serveur contrôle le rôle, l'ordre du circuit et l'immuabilité.
 */
export async function signerTransfertServeur(
  documentId: string,
  cle: TransfertCleValidation
): Promise<TransfertRecord> {
  const { data } = await api.post(`/api/transferts/${documentId}/sign`, {
    data: { role: CLE_VERS_SIGNATURE[cle] },
  });
  return mapTransfert(data?.data ?? {});
}

export interface RefOption {
  documentId: string;
  id?: number;
  nom: string;
  /** Abréviation de la direction (ex. « DAF ») — pour le rapprochement stable avec le département utilisateur. */
  abbreviation?: string;
  /** Direction de rattachement (services uniquement) — pour le filtrage Direction → Service */
  directionId?: string;
  /** Responsables du service (déchargés automatiquement à la sélection) */
  responsable?: string;
  depositaire?: string;
  chefService1?: string;
  chefService2?: string;
  /** Directeur de la direction (responsable de repli) */
  directeur?: string;
}

export interface MaterialOption {
  /** Id NUMÉRIQUE Strapi — c'est la valeur attendue dans `refId` de
   *  POST /api/upload pour rattacher une photo à la fiche. */
  id?: number;
  documentId: string;
  designation: string;
  categorie?: string;
  quantiteStock?: number;
  valeurUnitaire?: number;
  /** Champs complémentaires (écran Équipements / tableau de bord). */
  nomenclature?: string;
  /** Statut serveur : en_stock / distribue / maintenance / reforme / sortie. */
  statut?: string;
  /** Direction de rattachement de la fiche (relation `direction`, peuplée). */
  direction?: string;
  /** Service de rattachement de la fiche (relation `service`, peuplée). */
  service?: string;
  /** Localisation de la fiche (champ `localisation` du modèle material). */
  localisation?: string;
  dateCreation?: string;
  /** Photo de RÉFÉRENCE de la fiche (champ media `photos` de material).
   *  URL absolue déjà normalisée — la première sert de vignette. Optionnel :
   *  un matériel sans photo s'affiche normalement. */
  photos?: string[];
  /** Vignette de REPLI : photo de la LIGNE d'entrée rattachée à la fiche
   *  (relation `materiel` posée au rapprochement), URL absolue. Présente
   *  seulement si la fiche n'a pas encore de photo de référence. */
  photoDeLigne?: string;
}

/** Liste des fournisseurs (pour le formulaire « Nouvelle entrée »). */
export async function fetchFournisseurs(): Promise<RefOption[]> {
  try {
    const { data } = await api.get("/api/fournisseurs", {
      params: { "pagination[pageSize]": 100, sort: "nom:asc" },
      timeout: 5000,
    });
    return (data?.data ?? []).map((row: { documentId?: string; id: number; nom?: string }) => ({
      documentId: row.documentId || String(row.id),
      nom: row.nom || `Fournisseur #${row.id}`,
    }));
  } catch {
    return [];
  }
}

/** Liste des directions (pour le formulaire « Nouvelle entrée »). */
export async function fetchDirections(): Promise<RefOption[]> {
  try {
    return await fetchDirectionsOrThrow();
  } catch {
    return [];
  }
}

export async function fetchDirectionsOrThrow(): Promise<RefOption[]> {
  const { data } = await api.get("/api/directions", {
    params: { "pagination[pageSize]": 100, sort: "nom_direction:asc" },
    timeout: 5000,
  });
  return (data?.data ?? []).map(
    (row: {
      documentId?: string;
      id: number;
      nom_direction?: string;
      abreviation?: string;
      directeur?: string;
    }) => ({
      documentId: row.documentId || String(row.id),
      id: row.id,
      nom: row.nom_direction || `Direction #${row.id}`,
      abbreviation: row.abreviation || undefined,
      directeur: row.directeur || undefined,
    })
  );
}

/** Liste des services (pour le formulaire « Nouvelle entrée »).
 *  Chaque service porte sa direction de rattachement et ses responsables
 *  (dépositaire, chef de service 1, chef de service 2) : le formulaire
 *  filtre automatiquement les services de la direction sélectionnée. */
export async function fetchServices(): Promise<RefOption[]> {
  try {
    return await fetchServicesOrThrow();
  } catch {
    return [];
  }
}

export async function fetchServicesOrThrow(): Promise<RefOption[]> {
  const { data } = await api.get("/api/services", {
    params: {
      "pagination[pageSize]": 100,
      sort: "nom_service:asc",
      populate: "direction",
    },
    timeout: 5000,
  });
  return (data?.data ?? []).map(
    (row: {
      documentId?: string;
      id: number;
      nom_service?: string;
      responsable?: string;
      depositaire?: string;
      chef_service_1?: string;
      chef_service_2?: string;
      direction?: {
        documentId?: string;
        id: number;
        nom_direction?: string;
      } | null;
    }) => ({
      documentId: row.documentId || String(row.id),
      id: row.id,
      nom: row.nom_service || `Service #${row.id}`,
      directionId: row.direction?.documentId || undefined,
      responsable: row.responsable || undefined,
      depositaire: row.depositaire || undefined,
      chefService1: row.chef_service_1 || undefined,
      chefService2: row.chef_service_2 || undefined,
    })
  );
}

/** Liste des matériaux existants (pré-remplissage du formulaire + écran
 *  Équipements / indicateurs de stock du tableau de bord).
 *  Important : un retour [] peut être une VRAIE liste vide — distinguer
 *  l'échec réseau via fetchMaterialsOrThrow(). */
export async function fetchMaterials(): Promise<MaterialOption[]> {
  try {
    return await fetchMaterialsOrThrow();
  } catch {
    return [];
  }
}

interface StrapiLigneMateriel {
  documentId?: string;
  id: number;
  designation?: string;
  nomenclature?: string | null;
  statut?: string | null;
  quantite_stock?: number | null;
  valeur_unitaire?: number | null;
  categorie?: { nom?: string } | null;
  direction?: { nom_direction?: string | null } | null;
  service?: { nom_service?: string | null } | null;
  localisation?: string | null;
  createdAt?: string;
  /** Champ media `photos` (photo de référence de la fiche) : peuplé seulement
   *  si le client le demande — URL Strapi, normalisée en URL absolue. */
  photos?: Array<{ url?: string | null }> | null;
}

/** Mapping ligne `material` → MaterialOption. Source partagée par la lecture
 *  (GET /api/materials) et la création (POST /api/materials). */
function mapMateriel(row: StrapiLigneMateriel): MaterialOption {
  return {
    // `id` NUMÉRIQUE : valeur attendue dans `refId` de POST /api/upload pour
    // rattacher une photo à la fiche (clé primaire, jamais le documentId).
    id: row.id,
    documentId: row.documentId || String(row.id),
    designation: row.designation || `Matériel #${row.id}`,
    categorie: row.categorie?.nom || undefined,
    quantiteStock: row.quantite_stock ?? undefined,
    valeurUnitaire: row.valeur_unitaire ?? undefined,
    nomenclature: row.nomenclature || undefined,
    statut: row.statut || undefined,
    direction: row.direction?.nom_direction || undefined,
    service: row.service?.nom_service || undefined,
    localisation: row.localisation || undefined,
    dateCreation: row.createdAt || undefined,
    // Photos de référence : la PREMIÈRE sert de vignette (pas de galerie).
    // Aucune photo = tableau vide, jamais une erreur d'affichage.
    photos: (row.photos ?? [])
      .map((p) => urlMediaAffichable(p?.url))
      .filter((u): u is string => !!u),
  };
}

/**
 * Photos des LIGNES d'entrée rattachées à une fiche matériel, indexées par
 * `documentId` de la fiche (relation `materiel` posée après le rapprochement).
 *
 * Repli d'AFFICHAGE (écran Équipements) : certaines fiches n'ont pas encore de
 * photo de référence alors que leur ligne d'entrée, elle, en a une. Seule la
 * relation compte : aucune correspondance par désignation approximative.
 *
 * Échec de l'appel = aucune vignette de repli, jamais de blocage : les
 * matériels déjà lus restent affichés.
 */
async function fetchPhotosLignesParFiche(): Promise<Map<string, string>> {
  const parFiche = new Map<string, string>();
  let page = 1;
  let pageCount = 1;
  try {
    do {
      const { data } = await api.get("/api/entree-lignes", {
        params: {
          "pagination[page]": page,
          "pagination[pageSize]": 200,
          populate: ["materiel", "photos"],
        },
        timeout: 5000,
      });

      const rows: Array<{
        materiel?: { documentId?: string } | null;
        photos?: Array<{ url?: string | null }> | null;
      }> = data?.data ?? [];
      for (const row of rows) {
        const fiche = row.materiel?.documentId;
        const url = urlMediaAffichable(row.photos?.[0]?.url);
        if (fiche && url && !parFiche.has(fiche)) {
          parFiche.set(fiche, url);
        }
      }

      const pagination = data?.meta?.pagination;
      pageCount =
        pagination && typeof pagination.pageCount === "number"
          ? pagination.pageCount
          : 1;
      page++;
    } while (page <= pageCount);
  } catch {
    /* Repli optionnel : on retourne la carte partielle (souvent vide). */
  }
  return parFiche;
}

/** Comme fetchMaterials mais propage l'erreur : l'appelant peut afficher un
 *  état d'erreur explicite au lieu d'une liste vide silencieuse.
 *  Parcourt toutes les pages (meta.pagination) pour ne jamais tronquer silencieusement. */
export async function fetchMaterialsOrThrow(): Promise<MaterialOption[]> {
  const pageSize = 200;
  let page = 1;
  let pageCount = 1;
  const tousLesMateriels: MaterialOption[] = [];

  do {
    const { data } = await api.get("/api/materials", {
      params: {
        "pagination[page]": page,
        "pagination[pageSize]": pageSize,
        sort: "designation:asc",
        // `photos` : photo de référence de la fiche — sans ce populate la
        // vignette serait toujours vide après un simple rechargement.
        // `direction` / `service` : rattachement organisationnel de la fiche,
        // affiché dans l'écran Équipements (colonnes Direction / Service).
        populate: ["categorie", "photos", "direction", "service"],
      },
      timeout: 5000,
    });

    const rows = (data?.data ?? []).map((row: StrapiLigneMateriel) =>
      mapMateriel(row)
    );
    tousLesMateriels.push(...rows);

    const pagination = data?.meta?.pagination;
    if (pagination && typeof pagination.pageCount === "number") {
      pageCount = pagination.pageCount;
    } else if (
      pagination &&
      typeof pagination.total === "number" &&
      typeof pagination.pageSize === "number" &&
      pagination.pageSize > 0
    ) {
      pageCount = Math.ceil(pagination.total / pagination.pageSize);
    } else {
      pageCount = 1;
    }

    page++;
  } while (page <= pageCount);

  // Vignette de repli : photo de la LIGNE d'entrée rattachée à la fiche.
  // Une seule requête supplémentaire, et seulement s'il reste une fiche sans
  // photo de référence (sinon rien à replier).
  if (tousLesMateriels.some((m) => !m.photos?.[0])) {
    const photoParFiche = await fetchPhotosLignesParFiche();
    for (const materiel of tousLesMateriels) {
      if (materiel.photos?.[0]) continue;
      const url = photoParFiche.get(materiel.documentId);
      if (url) materiel.photoDeLigne = url;
    }
  }

  return tousLesMateriels;
}

/**
 * Charge les sorties depuis Strapi (/api/sorties).
 * Retourne `null` en cas d'indisponibilité, `[]` s'il répond sans donnée :
 * repli sur les données locales.
 */
export async function fetchSorties(): Promise<SortieRecord[] | null> {
  try {
    const { data } = await api.get("/api/sorties", {
      timeout: 5000,
      params: {
        sort: "date_sortie:desc",
        "pagination[pageSize]": 100,
        populate: {
          direction: true,
          service: true,
          pieces_jointes: true,
          demande: {
            populate: {
              demandeur: true,
              lignes: true,
            },
          },
          lignes: {
            populate: { materiel: { populate: ["categorie"] } },
          },
        },
      },
    });

    const rows: StrapiEntity[] = data?.data ?? [];
    return rows.map(mapSortie);
  } catch {
    return null;
  }
}
/**
 * Relit UNE sortie par son documentId, avec les relations complètes (lignes,
 * matériel, demande et demandeur). Sert aux arrivées reconstituées de la page
 * Réceptions : le PDF « Ordre d'entrée » et les signatures sont alors bâtis sur
 * les données du serveur, jamais sur l'état local.
 */
export async function fetchSortieParDocumentId(
  documentId: string
): Promise<SortieRecord | null> {
  if (!documentId) return null;
  try {
    const { data } = await api.get("/api/sorties", {
      timeout: 5000,
      params: {
        "filters[documentId][$eq]": documentId,
        "pagination[pageSize]": 1,
        populate: {
          direction: true,
          service: true,
          pieces_jointes: true,
          demande: {
            populate: {
              demandeur: true,
              lignes: true,
            },
          },
          lignes: {
            populate: { materiel: { populate: ["categorie"] } },
          },
        },
      },
    });

    const row = (data?.data ?? [])[0];
    return row ? mapSortie(row) : null;
  } catch {
    return null;
  }
}

export async function fetchSortiesAvecOptions(options: {
  pageSize?: number;
  sort?: string;
  populate?: any;
} = {}): Promise<SortieRecord[] | null> {
  try {
    const { data } = await api.get("/api/sorties", {
      timeout: 5000,
      params: {
        sort: options.sort ?? "date_sortie:desc",
        "pagination[pageSize]": options.pageSize ?? 100,
        populate: options.populate ?? {
          direction: true,
          service: true,
          pieces_jointes: true,
          demande: { populate: ["demandeur"] },
          lignes: {
            populate: { materiel: { populate: ["categorie"] } },
          },
        },
      },
    });

    const rows: StrapiEntity[] = data?.data ?? [];
    return rows.map(mapSortie);
  } catch {
    return null;
  }
}
/**
 * Récupère les sorties qui attendent la préparation du magasinier.
 * Utilise une pagination correcte pour récupérer toutes les données correspondantes,
 * même quand Strapi limite la taille de page.
 * @returns Les sorties en attente de préparation, ou null en cas d'erreur
 */
export async function fetchSortiesEnAttente(): Promise<SortieRecord[] | null> {
  try {
    const pageSize = 100; // Utiliser la taille maximale autorisée par Strapi
    let page = 1;
    let pageCount = 1;
    const sortiesEnAttente: SortieRecord[] = [];

    do {
      const { data } = await api.get("/api/sorties", {
        timeout: 5000,
        params: {
          // ⚠️ Valeur de l'ÉNUM SERVEUR (`en_preparation`), jamais le libellé
          // affiché « En préparation » : le second ne matche AUCUNE ligne.
          "filters[statut][$eq]": "en_preparation",
          "filters[magasinier_signed][$eq]": false,
          "sort": "date_sortie:desc",
          "pagination[page]": page,
          "pagination[pageSize]": pageSize,
          populate: {
            direction: true,
            service: true,
            pieces_jointes: true,
            demande: { populate: ["demandeur"] },
            lignes: {
              populate: { materiel: { populate: ["categorie"] } },
            },
          },
        },
      });

      const rows = (data?.data ?? []).map((row: StrapiEntity) =>
        mapSortie(row)
      );
      sortiesEnAttente.push(...rows);

      const pagination = data?.meta?.pagination;
      if (pagination && typeof pagination.pageCount === "number") {
        pageCount = pagination.pageCount;
      } else if (
        pagination &&
        typeof pagination.total === "number" &&
        typeof pagination.pageSize === "number" &&
        pagination.pageSize > 0
      ) {
        pageCount = Math.ceil(pagination.total / pagination.pageSize);
      } else {
        pageCount = 1;
      }

      page++;
    } while (page <= pageCount);

    return sortiesEnAttente;
  } catch {
    return null;
  }
}

/**
 * Récupère toutes les sorties en gérant correctement la pagination.
 * Similaire à fetchMaterialsOrThrow, cette fonction boucle sur toutes les pages
 * en utilisant meta.pagination.pageCount pour récupérer toutes les données,
 * même quand Strapi limite la taille de page.
 * @returns Toutes les sorties, ou null en cas d'erreur
 */
/**
 * Liste LÉGÈRE des ordres en attente de signature magasinier (statut
 * `en_preparation`, signature 1 absente), servie à la cloche et au badge.
 *
 * Contrairement à fetchAllSortiesOrThrow, AUCUN `populate` : la requête ne
 * charge jamais le détail (lignes, matériel, direction) — celui-ci n'est
 * demandé que par l'onglet Distribution. Les colonnes lues sont limitées à
 * celles dont la cloche a besoin.
 */
export async function fetchOrdresPourAlertes(): Promise<SortieRecord[] | null> {
  const pageSize = 100;
  let page = 1;
  let pageCount = 1;
  const ordres: SortieRecord[] = [];

  try {
    do {
      const { data } = await api.get("/api/sorties", {
        timeout: 5000,
        params: {
          "filters[statut][$eq]": "en_preparation",
          "filters[magasinier_signed][$eq]": false,
          "sort": "date_sortie:desc",
          "pagination[page]": page,
          "pagination[pageSize]": pageSize,
          fields: ["documentId", "reference", "date_sortie", "statut", "magasinier_signed"],
        },
      });

      const rows: StrapiEntity[] = data?.data ?? [];
      ordres.push(...rows.map(mapSortie));

      const pagination = data?.meta?.pagination;
      pageCount =
        pagination && typeof pagination.pageCount === "number"
          ? pagination.pageCount
          : 1;
      page++;
    } while (page <= pageCount);

    return ordres;
  } catch {
    return null;
  }
}

export async function fetchAllSortiesOrThrow(): Promise<SortieRecord[]> {
  const pageSize = 100; // Utiliser la taille maximale autorisée par Strapi
  let page = 1;
  let pageCount = 1;
  const toutesLesSorties: SortieRecord[] = [];

  do {
    const { data } = await api.get("/api/sorties", {
      timeout: 5000,
      params: {
        sort: "date_sortie:desc",
        "pagination[page]": page,
        "pagination[pageSize]": pageSize,
        populate: {
          direction: true,
          service: true,
          pieces_jointes: true,
          demande: {
            populate: {
              demandeur: true,
              lignes: true,
            },
          },
          lignes: {
            populate: { materiel: { populate: ["categorie"] } },
          },
        },
      },
    });

    const rows = (data?.data ?? []).map((row: StrapiEntity) =>
      mapSortie(row)
    );
    toutesLesSorties.push(...rows);

    const pagination = data?.meta?.pagination;
    if (pagination && typeof pagination.pageCount === "number") {
      pageCount = pagination.pageCount;
    } else if (
      pagination &&
      typeof pagination.total === "number" &&
      typeof pagination.pageSize === "number" &&
      pagination.pageSize > 0
    ) {
      pageCount = Math.ceil(pagination.total / pagination.pageSize);
    } else {
      pageCount = 1;
    }

    page++;
  } while (page <= pageCount);

  return toutesLesSorties;
}

/**
 * Compte les sorties qui attendent la signature du magasinier.
 * Utilise les filtres serveur et pagination avec compte pour récupérer uniquement le total.
 * @returns Le nombre de sorties en attente de préparation, ou null en cas d'erreur
 */
export async function countSortiesPourPreparation(): Promise<number | null> {
  try {
    const { data } = await api.get("/api/sorties", {
      timeout: 5000,
      params: {
        // Filtre côté serveur sur l'ÉNUM brute — « En préparation » ne
        // correspond à aucune valeur stockée (schéma : demandee,
        // en_preparation, validee, sortie_effectuee, annulee) et retournait
        // toujours 0.
        "filters[statut][$eq]": "en_preparation",
        "filters[magasinier_signed][$eq]": false,
        // pageSize=1 : on ne veut QUE le total, jamais le détail.
        "pagination[pageSize]": 1,
        "pagination[withCount]": true,
      },
    });

    // Avec pagination[withCount]=true, la réponse contient un objet meta.pagination
    // avec le compte total
    return data?.meta?.pagination?.total ?? 0;
  } catch {
    return null;
  }
}

/**
 * Compte les ordres en attente de la signature du dépositaire : le magasinier
 * a signé, le dépositaire n'a pas encore signé, et l'ordre reste en préparation.
 */
export async function countSortiesASignerDepositaire(): Promise<number | null> {
  try {
    const { data } = await api.get("/api/sorties", {
      timeout: 5000,
      params: {
        "filters[statut][$eq]": "en_preparation",
        "filters[magasinier_signed][$eq]": true,
        "filters[depositaire_signed][$eq]": false,
        "pagination[pageSize]": 1,
        "pagination[withCount]": true,
      },
    });
    return data?.meta?.pagination?.total ?? 0;
  } catch {
    return null;
  }
}

/**
 * Ordres en attente de la signature 2 (dépositaire) : le magasinier a signé la
 * préparation, le dépositaire ne l'a pas encore fait. Mêmes filtres SERVEUR que
 * `countSortiesASignerDepositaire`, mais on lit les références pour alimenter
 * l'alerte « nouvel ordre à signer » de la cloche.
 */
export async function fetchOrdresASignerDepositaire(): Promise<
  SortieRecord[] | null
> {
  const pageSize = 100;
  let page = 1;
  let pageCount = 1;
  const ordres: SortieRecord[] = [];

  try {
    do {
      const { data } = await api.get("/api/sorties", {
        timeout: 5000,
        params: {
          "filters[statut][$eq]": "en_preparation",
          "filters[magasinier_signed][$eq]": true,
          "filters[depositaire_signed][$eq]": false,
          "sort": "date_sortie:desc",
          "pagination[page]": page,
          "pagination[pageSize]": pageSize,
          fields: [
            "documentId",
            "reference",
            "date_sortie",
            "statut",
            "magasinier_signed",
            "depositaire_signed",
          ],
        },
      });

      const rows: StrapiEntity[] = data?.data ?? [];
      ordres.push(...rows.map(mapSortie));

      const pagination = data?.meta?.pagination;
      pageCount =
        pagination && typeof pagination.pageCount === "number"
          ? pagination.pageCount
          : 1;
      page++;
    } while (page <= pageCount);

    return ordres;
  } catch {
    return null;
  }
}

/**
 * Compte les ordres à AUTORISER par le chef logistique : statut en_preparation,
 * signatures 1 et 2 posées, signature 3 absente. Filtre SERVEUR + pageSize=1 :
 * on ne veut QUE le total (badge du menu), jamais le détail.
 */
export async function countSortiesAAutoriser(): Promise<number | null> {
  try {
    const { data } = await api.get("/api/sorties", {
      timeout: 5000,
      params: {
        "filters[statut][$eq]": "en_preparation",
        "filters[magasinier_signed][$eq]": true,
        "filters[depositaire_signed][$eq]": true,
        "filters[logistique_signed][$eq]": false,
        // pageSize=1 : seul le total compte.
        "pagination[pageSize]": 1,
        "pagination[withCount]": true,
      },
    });
    return data?.meta?.pagination?.total ?? 0;
  } catch {
    return null;
  }
}

/**
 * Liste LÉGÈRE des ordres à autoriser (mêmes filtres serveur, AUCUN populate) :
 * alimente l'alerte « Nouvel ordre à autoriser » sans jamais charger le détail.
 */
export async function fetchOrdresAAutoriser(): Promise<SortieRecord[] | null> {
  const pageSize = 100;
  let page = 1;
  let pageCount = 1;
  const ordres: SortieRecord[] = [];

  try {
    do {
      const { data } = await api.get("/api/sorties", {
        timeout: 5000,
        params: {
          "filters[statut][$eq]": "en_preparation",
          "filters[magasinier_signed][$eq]": true,
          "filters[depositaire_signed][$eq]": true,
          "filters[logistique_signed][$eq]": false,
          "sort": "date_sortie:desc",
          "pagination[page]": page,
          "pagination[pageSize]": pageSize,
          fields: [
            "documentId",
            "reference",
            "date_sortie",
            "statut",
            "magasinier_signed",
            "depositaire_signed",
            "logistique_signed",
          ],
        },
      });

      const rows: StrapiEntity[] = data?.data ?? [];
      ordres.push(...rows.map(mapSortie));

      const pagination = data?.meta?.pagination;
      pageCount =
        pagination && typeof pagination.pageCount === "number"
          ? pagination.pageCount
          : 1;
      page++;
    } while (page <= pageCount);

    return ordres;
  } catch {
    return null;
  }
}

/**
 * Liste LÉGÈRE des ordres ACCEPTÉS par le chef logistique (3ᵉ signature,
 * statut serveur `validee`) et pas encore remis : c'est ce déclenchement qui
 * alimente la notification du dépositaire (« le chef log a accepté la sortie »)
 * et l'écriture au journal comptable. Filtre SERVEUR, aucun populate.
 */
export async function fetchOrdresValidesPourDepositaire(): Promise<
  SortieRecord[] | null
> {
  const pageSize = 100;
  let page = 1;
  let pageCount = 1;
  const ordres: SortieRecord[] = [];

  try {
    do {
      const { data } = await api.get("/api/sorties", {
        timeout: 5000,
        params: {
          // ⚠️ Valeur de l'ÉNUM SERVEUR (`validee`), jamais le libellé affiché.
          "filters[statut][$eq]": "validee",
          "filters[logistique_signed][$eq]": true,
          "sort": "date_sortie:desc",
          "pagination[page]": page,
          "pagination[pageSize]": pageSize,
          fields: [
            "documentId",
            "reference",
            "date_sortie",
            "statut",
            "magasinier_signed",
            "depositaire_signed",
            "logistique_signed",
            "date_signature_logistique",
          ],
        },
      });

      const rows: StrapiEntity[] = data?.data ?? [];
      ordres.push(...rows.map(mapSortie));

      const pagination = data?.meta?.pagination;
      pageCount =
        pagination && typeof pagination.pageCount === "number"
          ? pagination.pageCount
          : 1;
      page++;
    } while (page <= pageCount);

    return ordres;
  } catch {
    return null;
  }
}
// ---------------------------------------------------------------------------
// Réceptions physiques : persistance via l'API backend /api/receptions-physiques
// ---------------------------------------------------------------------------

export type StatutReceptionPhysique = "conforme" | "anomalie";

export type TypeAnomalieReception = "manquant" | "endommage" | "incorrect";

export interface ReceptionPhysiqueCreatePayload {
  /** Réception d'un ordre de sortie (exclusif avec `transfertId`). */
  sortieId?: string;
  /** Réception d'un transfert inter-directions entrant (exclusif avec `sortieId`). */
  transfertId?: string;
  date_reception?: string;
  statut?: StatutReceptionPhysique;
  type_anomalie?: TypeAnomalieReception;
  description_anomalie?: string;
  quantite_prevue: number;
  quantite_recue: number;
  utilisateur: string;
}

export interface ReceptionPhysiqueRecord {
  id: string;
  documentId?: string;
  sortieId?: string;
  /** Transfert entrant réceptionné (aucune sortie associée). */
  transfertId?: string;
  date_reception: string;
  statut: StatutReceptionPhysique;
  type_anomalie?: TypeAnomalieReception;
  description_anomalie?: string;
  quantite_prevue: number;
  quantite_recue: number;
  utilisateur: string;
  createdAt?: string;
  updatedAt?: string;
}

/** Mappe un type d'anomalie frontend vers l'énumération backend.
 *  "autre" n'a pas d'équivalent côté serveur → retourne undefined (champ omis). */
function mapTypeAnomalieBackend(
  type: "quantite" | "etat" | "conformite" | "autre"
): TypeAnomalieReception | undefined {
  switch (type) {
    case "quantite":
      return "incorrect";
    case "etat":
      return "endommage";
    case "conformite":
      return "incorrect";
    case "autre":
      return undefined;
  }
}

/** Crée une réception physique côté serveur.
 *  POST /api/receptions-physiques — rôle demandeur requis, sortie en statut
 *  `sortie_effectuee` appartenant à la direction du demandeur.
 *  Aucun débit de stock n'est effectué par cette route (le stock a déjà été
 *  débité à la signature logistique).
 */
export async function creerReceptionPhysique(
  payload: ReceptionPhysiqueCreatePayload
): Promise<ReceptionPhysiqueRecord> {
  const { data } = await api.post("/api/receptions-physiques", { data: payload });
  return data?.data ?? data;
}

/** Liste les réceptions physiques (filtrées par direction côté serveur si demandeur).
 *  La relation `sortie` est peuplée pour accéder à la référence et à la direction.
 */
export async function listerReceptionsPhysiques(): Promise<
  ReceptionPhysiqueRecord[] | null
> {
  try {
    const { data } = await api.get("/api/receptions-physiques", {
      timeout: 5000,
      params: {
        populate: {
          sortie: {
            populate: { direction: true },
          },
          transfert: true,
        },
      },
    });
    const rows: Array<ReceptionPhysiqueRecord> = (data?.data ?? []).map((row: any) => ({
      ...row,
      // Strapi 5 retourne la relation `sortie` comme un objet peuplé
      // ({ documentId, id, ... }), jamais comme un champ plat `sortieId`.
      // Strapi 5 retourne la relation `sortie` comme un objet peuplé
      // ({ documentId, id }), jamais comme un champ plat `sortieId`.
      // On extrait l'identifiant de la sortie pour que le calcul du reliquat
      // (getQuantiteDejaRecue / getReliquat / sortiesRéceptionnables) puisse
      // faire correspondre chaque réception à sa sortie.
      // Strapi 5 retourne la relation `sortie` comme un objet peuplé
      // ({ documentId, id }), jamais comme un champ plat `sortieId`.
      // On extrait l'identifiant de la sortie pour que le calcul du reliquat
      // (getQuantiteDejaRecue / getReliquat / sortiesRéceptionnables) puisse
      // faire correspondre chaque réception à sa sortie.
      sortieId: row.sortie?.documentId || row.sortieId || undefined,
      transfertId: row.transfert?.documentId || row.transfertId || undefined,
    }));
    return rows;
  } catch {
    return null;
  }
}

/** Récupère une réception physique par son documentId. */
export async function getReceptionPhysique(
  documentId: string
): Promise<ReceptionPhysiqueRecord | null> {
  try {
    const { data } = await api.get(`/api/receptions-physiques/${documentId}`, {
      timeout: 5000,
    });
    return data?.data ?? null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Types exposés au frontend (structure attendue par les composants)
// ---------------------------------------------------------------------------
export interface OrgEmployee {
  id: number;
  name: string;
  im: string;
  fonction: string;
  email: string;
  phone: string;
  CIN: string;
  status: "Actif" | "Inactif" | "Congé";
}

export interface OrgService {
  id: number;
  name: string;
  manager: string;
  managerEmail: string;
  description: string;
  location: string;
  employees: OrgEmployee[];
}

export interface OrgDirection {
  id: number;
  name: string;
  director: string;
  directorEmail: string;
  description: string;
  location: string;
  services: OrgService[];
}

// ---------------------------------------------------------------------------
// Types renvoyés par l'API Strapi 5
// ---------------------------------------------------------------------------
interface StrapiEmployee {
  id: number;
  documentId: string;
  im?: string;
  CIN?: string;
  nom?: string;
  prenom?: string;
  fonction?: string;
  email?: string;
  phone?: string;
  statut?: "actif" | "inactif" | "congé";
}

interface StrapiService {
  id: number;
  documentId: string;
  nom_service?: string;
  description?: string;
  responsable?: string;
  responsable_email?: string;
  localisation?: string;
  employees?: StrapiEmployee[];
}

interface StrapiDirection {
  id: number;
  documentId: string;
  nom_direction?: string;
  abreviation?: string;
  description?: string;
  directeur?: string;
  directeur_email?: string;
  localisation?: string;
  services?: StrapiService[];
}

function mapStatut(statut?: string): OrgEmployee["status"] {
  switch (statut) {
    case "inactif":
      return "Inactif";
    case "congé":
      return "Congé";
    default:
      return "Actif";
  }
}

/**
 * Récupère l'organigramme complet (directions -> services -> employés)
 * depuis le backend Strapi.
 */
/** Données saisies dans la modale « Nouvelle Direction ». */
export interface NouvelleDirectionPayload {
  nom_direction: string;
  abreviation?: string;
  description?: string;
  directeur?: string;
  directeur_email?: string;
  localisation?: string;
}

/**
 * Crée une direction dans la base.
 * L'action backend est réservée au rôle admin ; elle écrit en statut publié.
 */
export async function createDirection(
  payload: NouvelleDirectionPayload
): Promise<void> {
  await api.post("/api/directions/create-direction", { data: payload });
}

export async function updateDirection(
  id: number,
  payload: Partial<NouvelleDirectionPayload>
): Promise<void> {
  await api.put(`/api/directions/${id}/update-direction`, { data: payload });
}

export async function fetchOrganisation(): Promise<OrgDirection[]> {
  const { data } = await api.get("/api/directions", {
    params: {
      "populate[services][populate][0]": "employees",
      "sort[0]": "nom_direction:asc",
    },
  });

  const rows: StrapiDirection[] = data?.data ?? [];

  return rows.map((direction) => ({
    id: direction.id,
    name: direction.nom_direction ?? "",
    director: direction.directeur ?? "",
    directorEmail: direction.directeur_email ?? "",
    description: direction.description ?? "",
    location: direction.localisation ?? "",
    services: (direction.services ?? []).map((service) => ({
      id: service.id,
      name: service.nom_service ?? "",
      manager: service.responsable ?? "",
      managerEmail: service.responsable_email ?? "",
      description: service.description ?? "",
      location: service.localisation ?? "",
      employees: (service.employees ?? []).map((employee) => ({
        id: employee.id,
        name: [employee.prenom, employee.nom].filter(Boolean).join(" "),
        im: employee.im ?? "",
        fonction: employee.fonction ?? "",
        email: employee.email ?? "",
        phone: employee.phone ?? "",
        CIN: employee.CIN ?? "",
        status: mapStatut(employee.statut),
      })),
    })),
  }));
}
// ---------------------------------------------------------------------------
// MOUVEMENTS — traces de traçabilité lues en base (GET /api/mouvements)
//
// Le contrôleur serveur expose la route en LECTURE SEULE (aucune écriture :
// les mouvements sont créés par les circuits entrée / sortie). Chaque trace
// porte sa référence (ENT-AAAA-NNN ou SOR-AAAA-NNN), son type, son auteur,
// son action, le matériel et la quantité.
//
// La DIRECTION et le N° DE SÉRIE ne sont pas stockés sur le mouvement : ils
// viennent de la pièce liée (`entree` / `sortie`) que l'on peuple ici. Une
// relation non lisible pour le rôle connecté revient vide : les colonnes
// affichent alors « — », jamais une valeur inventée.
// ---------------------------------------------------------------------------

/** Ligne serveur `api::mouvement.mouvement` (relations peuplées). */
interface RowMouvement {
  id?: number;
  documentId?: string;
  reference?: string | null;
  type?: string | null;
  date_mouvement?: string | null;
  createdAt?: string | null;
  utilisateur?: string | null;
  action?: string | null;
  materiel?: string | null;
  quantite?: number | null;
  statut?: string | null;
  observations?: string | null;
  entree?: {
    documentId?: string;
    reference?: string | null;
    bon_livraison?: string | null;
    fournisseur?: { nom?: string | null } | null;
    service?: { nom_service?: string | null } | null;
    direction?: { nom_direction?: string | null; abreviation?: string | null } | null;
    lignes?: Array<{
      designation?: string | null;
      quantite?: number | null;
      materiel?: { designation?: string | null } | null;
    }> | null;
  } | null;
  sortie?: {
    documentId?: string;
    reference?: string | null;
    detenteur_nom?: string | null;
    detenteur_fonction?: string | null;
    service?: { nom_service?: string | null } | null;
    direction?: { nom_direction?: string | null; abreviation?: string | null } | null;
    /** DEMANDE liée : source du détenteur/fonction/service à la création. */
    demande?: {
      reference?: string | null;
      detenteur_nom?: string | null;
      detenteur_fonction?: string | null;
      service?: { nom_service?: string | null } | null;
      direction?: { nom_direction?: string | null; abreviation?: string | null } | null;
      lignes?: Array<{
        designation?: string | null;
        detenteur?: string | null;
      }> | null;
    } | null;
    lignes?: Array<{
      designation?: string | null;
      quantite?: number | null;
      materiel?: { designation?: string | null } | null;
    }> | null;
  } | null;
}

/** Une ligne de la pièce liée (entrée ou sortie). */
export interface MouvementLigne {
  designation: string;
  quantite: number;
}

/** Pièce liée au mouvement : l'ARRIVÉE MATÉRIEL ou la SORTIE concernée. */
export interface MouvementPiece {
  documentId?: string;
  reference: string;
  direction: string;
  service: string;
  /** Arrivée matériel uniquement. */
  fournisseur?: string;
  bonLivraison?: string;
  /** Sortie uniquement : détenteur du matériel. */
  detenteur?: string;
  detenteurFonction?: string;
  /** Sortie liée à une demande : référence de la demande d'origine. */
  demandeReference?: string;
  lignes: MouvementLigne[];
}

/** Statuts de trace repris de la table `mouvements`, sans regroupement
 *  abusif : « en_preparation » reste « En préparation », etc. */
export type StatutMouvement =
  | "Brouillon"
  | "En attente"
  | "En préparation"
  | "Vérifiée"
  | "Validé"
  | "Sortie effectuée"
  | "Annulé";

/** Un mouvement tel que l'affiche l'écran « Mouvements ». */
export interface MouvementRecord {
  /** Id numérique Strapi (clé React stable). */
  id: number;
  documentId?: string;
  /** Référence de la pièce d'origine : ENT-AAAA-NNN ou SOR-AAAA-NNN. */
  reference: string;
  /** Libellé métier : le type `entree` correspond au module « Arrivée Matériel ». */
  type: "Arrivée matériel" | "Sortie";
  equipement: string;
  direction: string;
  agent: string;
  /** AAAA-MM-JJ */
  date: string;
  /** HH:MM — heure de création de la trace (vide si inconnue). */
  heure: string;
  /** Libellé fidèle au statut enregistré sur la trace (base `mouvements`). */
  statut: StatutMouvement;
  action: string;
  quantite: number;
  observations: string;
  /** Détail de la pièce liée (arrivée matériel ou sortie), pour l'écran
   *  « Détails ». Absent si la relation n'est pas lisible par le rôle. */
  piece?: MouvementPiece;
}

/** Statuts serveur → libellés de l'écran. Chaque valeur de la base est
 *  restituée telle quelle : aucune étape n'est fondue dans « En attente ». */
const STATUTS_MOUVEMENT: Record<string, MouvementRecord["statut"]> = {
  brouillon: "Brouillon",
  en_attente: "En attente",
  en_preparation: "En préparation",
  verifiee: "Vérifiée",
  validee: "Validé",
  sortie_effectuee: "Sortie effectuée",
  rejetee: "Annulé",
  annulee: "Annulé",
  demandee: "En attente",
};

function nomDirectionMouvement(
  relation?: { nom_direction?: string | null; abreviation?: string | null } | null
): string {
  if (!relation) return "";
  return relation.nom_direction || relation.abreviation || "";
}

/** N° de série : référence de la 1ʳᵉ ligne d'entrée, sinon série de la fiche
 *  matériel de la ligne (entrée ou sortie). */
/**
 * « Nom, fonction » → { nom, fonction }.
 *
 * La saisie libre du détenteur dans une ligne de demande combine les deux
 * (`detenteur` = « Rakoto, CHEF SERVICE REFORME »). On ne sépare QUE sur le
 * premier séparateur, et une valeur sans séparateur reste un nom entier.
 */
function separerDetenteur(valeur?: string | null): {
  nom: string;
  fonction: string;
} {
  const texte = (valeur || "").trim();
  if (!texte) return { nom: "", fonction: "" };
  const separateur = texte.indexOf(",");
  if (separateur < 0) return { nom: texte, fonction: "" };
  return {
    nom: texte.slice(0, separateur).trim(),
    fonction: texte.slice(separateur + 1).trim(),
  };
}

/** Pièce liée : l'entrée (arrivée matériel) sinon la sortie. */
function pieceDuMouvement(row: RowMouvement): MouvementPiece | undefined {
  const entree = row.entree;
  if (entree) {
    return {
      documentId: entree.documentId,
      reference: entree.reference || "—",
      direction: nomDirectionMouvement(entree.direction) || "—",
      service: entree.service?.nom_service || "—",
      fournisseur: entree.fournisseur?.nom || "—",
      bonLivraison: entree.bon_livraison || "—",
      lignes: (entree.lignes ?? []).map((l) => ({
        designation: l.designation || l.materiel?.designation || "—",
        quantite: Number(l.quantite) || 0,
      })),
    };
  }
  const sortie = row.sortie;
  if (sortie) {
    const demande = sortie.demande;
    // Détenteur : la SORTIE le porte après la remise ; sinon il vient de la
    // DEMANDE liée (en-tête, à défaut la ligne du matériel concerné). Le lien
    // est celui enregistré en base (sorties_demande_lnk).
    const detenteursParDesignation = new Map<string, string>();
    for (const ligne of demande?.lignes ?? []) {
      const designation = (ligne.designation || "").trim().toLowerCase();
      const detenteur = (ligne.detenteur || "").trim();
      if (designation && detenteur) {
        detenteursParDesignation.set(designation, detenteur);
      }
    }
    const premiereLigne = (sortie.lignes ?? [])[0];
    const designationPremiere = (
      premiereLigne?.designation ||
      premiereLigne?.materiel?.designation ||
      ""
    )
      .trim()
      .toLowerCase();
    const depuisLigne = separerDetenteur(
      detenteursParDesignation.get(designationPremiere)
    );

    return {
      documentId: sortie.documentId,
      reference: sortie.reference || "—",
      direction:
        nomDirectionMouvement(sortie.direction) ||
        nomDirectionMouvement(demande?.direction) ||
        "—",
      service:
        sortie.service?.nom_service ||
        demande?.service?.nom_service ||
        "—",
      detenteur:
        (sortie.detenteur_nom || "").trim() ||
        (demande?.detenteur_nom || "").trim() ||
        depuisLigne.nom,
      detenteurFonction:
        (sortie.detenteur_fonction || "").trim() ||
        (demande?.detenteur_fonction || "").trim() ||
        depuisLigne.fonction,
      demandeReference: demande?.reference || undefined,
      lignes: (sortie.lignes ?? []).map((l) => ({
        designation: l.designation || l.materiel?.designation || "—",
        quantite: Number(l.quantite) || 0,
      })),
    };
  }
  return undefined;
}

/** Ligne serveur → MouvementRecord (aucune donnée inventée). */
export function mapMouvement(row: RowMouvement): MouvementRecord {
  const date = (row.date_mouvement || row.createdAt || "").slice(0, 10);
  const heure = row.createdAt
    ? new Date(row.createdAt).toLocaleTimeString("fr-FR", {
        hour: "2-digit",
        minute: "2-digit",
      })
    : "";
  const statutServeur = (row.statut || "").toLowerCase();
  return {
    id: Number(row.id) || 0,
    documentId: row.documentId,
    reference: row.reference || "—",
    type: (row.type || "").toLowerCase() === "entree" ? "Arrivée matériel" : "Sortie",
    equipement: row.materiel || "—",
    direction:
      nomDirectionMouvement(row.entree?.direction) ||
      nomDirectionMouvement(row.sortie?.direction),
    agent: row.utilisateur || "—",
    date: date || "—",
    heure,
    statut: STATUTS_MOUVEMENT[statutServeur] ?? "En attente",
    action: row.action || "—",
    quantite: Number(row.quantite) || 0,
    observations: row.observations || "",
    piece: pieceDuMouvement(row),
  };
}

const PARAMS_MOUVEMENTS = {
  sort: "createdAt:desc",
  "pagination[pageSize]": 200,
} as const;

/**
 * Liste des mouvements en base, du plus récent au plus ancien.
 *
 * `null` = backend injoignable / session absente : l'écran le dit et n'affiche
 * pas de liste vide trompeuse. Le premier appel peuple les relations
 * (direction, lignes, matériel) ; si l'API refuse un populate (permission d'un
 * rôle), un second appel SANS populate garde la liste utilisable.
 */
export async function fetchMouvements(): Promise<MouvementRecord[]> {
  try {
    const { data } = await api.get("/api/mouvements", {
      params: {
        ...PARAMS_MOUVEMENTS,
        populate: {
          entree: {
            populate: {
              direction: true,
              service: true,
              fournisseur: true,
              lignes: { populate: { materiel: true } },
            },
          },
          sortie: {
            populate: {
              direction: true,
              service: true,
              // DEMANDE liée : détenteur/fonction/service d'origine.
              demande: {
                populate: {
                  direction: true,
                  service: true,
                  lignes: true,
                },
              },
              lignes: { populate: { materiel: true } },
            },
          },
        },
      },
    });
    return (data?.data ?? []).map(mapMouvement);
  } catch {
    try {
      const { data } = await api.get("/api/mouvements", { params: PARAMS_MOUVEMENTS });
      return (data?.data ?? []).map(mapMouvement);
    } catch (fallbackError) {
      throw fallbackError;
    }
  }
}

// ---------------------------------------------------------------------------
// Remises détenteur (bon de remise au détenteur)
// ---------------------------------------------------------------------------

export interface RemiseDetenteurLigne {
  id: string;
  documentId: string;
  sortie_ligne: {
    documentId: string;
    designation: string;
    quantite: number;
  };
  detenteur_nom: string;
  detenteur_fonction: string;
  observation?: string;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
}

export interface RemiseDetenteurSortie {
  documentId: string;
  reference: string;
  dateSortie: string;
  materiel: string;
  quantite: number;
  beneficiaire: string;
  direction: string;
  serviceDemandeur: string;
  remise_detenteur_cloturee: boolean;
}

export interface RemiseDetenteur {
  id: string;
  documentId: string;
  reference: string;
  date_remise: string;
  sortie: RemiseDetenteurSortie;
  lignes: RemiseDetenteurLigne[];
  attestation: boolean;
  createdAt: string;
  updatedAt: string;
  publishedAt: string;
}

export interface CreateRemiseDetenteurPayload {
  sortie: string; // documentId de la sortie
  date_remise: string; // ISO date string
  materiels: Array<{
    ligne: string; // documentId de la ligne de sortie
    detenteur_nom: string;
    detenteur_fonction: string;
    observation?: string;
  }>;
  attestation: boolean;
}

/**
 * Liste les remises détenteur.
 * GET /api/remises-detenteurs — rôles demandeur, dépositaire, admin
 * Populate: lignes + sortie (pour la référence et les détails)
 */
export async function fetchRemisesDetenteurs(): Promise<RemiseDetenteur[] | null> {
  try {
    const { data } = await api.get("/api/remises-detenteurs", {
      timeout: 5000,
      params: {
        populate: {
          lignes: {
            populate: { sortie_ligne: true },
          },
          sortie: true,
        },
        sort: "date_remise:desc",
        "pagination[pageSize]": 100,
      },
    });
    const rows: Array<any> = data?.data ?? [];
    return rows.map((row) => ({
      id: row.id || row.documentId,
      documentId: row.documentId,
      reference: row.reference,
      date_remise: row.date_remise,
      sortie: row.sortie,
      lignes: row.lignes ?? [],
      attestation: row.attestation,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      publishedAt: row.publishedAt,
    }));
  } catch {
    return null;
  }
}

/**
 * Récupère une remise détenteur par son documentId.
 * GET /api/remises-detenteurs/:documentId
 */
export async function fetchRemiseDetenteur(
  documentId: string
): Promise<RemiseDetenteur | null> {
  try {
    const { data } = await api.get(`/api/remises-detenteurs/${documentId}`, {
      timeout: 5000,
      params: {
        populate: {
          lignes: {
            populate: { sortie_ligne: true },
          },
          sortie: true,
        },
      },
    });
    const row = data?.data;
    if (!row) return null;
    return {
      id: row.id || row.documentId,
      documentId: row.documentId,
      reference: row.reference,
      date_remise: row.date_remise,
      sortie: row.sortie,
      lignes: row.lignes ?? [],
      attestation: row.attestation,
      createdAt: row.createdAt,
      updatedAt: row.updatedAt,
      publishedAt: row.publishedAt,
    };
  } catch {
    return null;
  }
}

/**
 * Crée une remise détenteur côté serveur.
 * POST /api/remises-detenteurs — rôle demandeur ou dépositaire requis
 * La sortie doit être en statut `sortie_effectuee`, avoir les 3 signatures,
 * avoir une réception physique (quantite_recue > 0), et ne pas avoir déjà
 * une remise cloturée (remise_detenteur_cloturee = false).
 * Le stock n'est PAS touché ici (déjà débité à la signature logistique).
 */
export async function createRemiseDetenteur(
  payload: CreateRemiseDetenteurPayload
): Promise<RemiseDetenteur> {
  const { data: reponse } = await api.post(
    "/api/remises-detenteurs",
    { data: payload },
    { timeout: 30000 }
  );
  const row = reponse.data;
  return {
    id: row.id || row.documentId,
    documentId: row.documentId,
    reference: row.reference,
    date_remise: row.date_remise,
    sortie: row.sortie,
    lignes: row.lignes ?? [],
    attestation: row.attestation,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    publishedAt: row.publishedAt,
  };
}

// ---------------------------------------------------------------------------
// Journal comptable — exports officiels générés par le serveur
// ---------------------------------------------------------------------------

export type FormatExportJournal = 'pdf' | 'xlsx';

export interface FiltresExportJournal {
  q?: string;
  sens?: string;
  origine?: string;
  dateDebut?: string;
  dateFin?: string;
}

/**
 * Télécharge le registre officiel produit par le backend (PDF ou Excel).
 *
 * Le fichier est construit côté serveur à partir de la BASE (entrées validées
 * et sorties comptabilisées) : aucune donnée n'est assemblée dans le
 * navigateur. Les filtres de l'écran sont transmis pour que le document
 * corresponde à ce qui est affiché.
 */
export async function exporterJournalDepuisServeur(
  format: FormatExportJournal,
  filtres: FiltresExportJournal = {}
): Promise<Blob> {
  const params: Record<string, string> = {};
  if (filtres.q) params.q = filtres.q;
  if (filtres.sens && filtres.sens !== 'tout') params.sens = filtres.sens;
  if (filtres.origine) params.origine = filtres.origine;
  if (filtres.dateDebut) params.dateDebut = filtres.dateDebut;
  if (filtres.dateFin) params.dateFin = filtres.dateFin;

  const { data } = await api.get(`/api/rapports/journal/${format}`, {
    params,
    responseType: 'blob',
    timeout: 60000,
  });
  return data as Blob;
}
