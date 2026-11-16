import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./ui/card";
import { Button } from "./ui/button";
import { Badge } from "./ui/badge";
import { Input } from "./ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import {
  BookOpen,
  Search,
  Filter,
  Eye,
  Package,
  TrendingUp,
  AlertTriangle,
  Calendar,
  Euro,
  Hash,
  Building,
  Grid3X3,
  List,
  RefreshCw,
  ArrowUpFromLine,
  FileSpreadsheet,
  FileDown,
  Edit,
} from "lucide-react";

import {
  creerRegistreComptable,
  filtrerLignesJournal,
  trierLignesJournal,
  statistiquesRegistre,
  type JournalLigne,
} from "../lib/journal-registre";
import {
  exporterJournalDepuisServeur,
  fetchEntreeParId,
  fetchEntrees,
  fetchEntreesDetail,
  fetchSorties,
  fetchMaterialsOrThrow,
  type EchecApi,
} from "../lib/api";
import {
  construireOrdreEntree,
  genererPdfOrdreEntree,
} from "../lib/ordreDocument";
import { MaterialPhoto } from "./MaterialPhoto";
import { toast } from "sonner";

// ---------------------------------------------------------------------------
// Type interne du Journal : une ligne est soit une vraie écriture (JournalLigne),
// soit une entrée en cours (EntreeRecord non validée) pour l'onglet dédié.
// ---------------------------------------------------------------------------

/** Représente une entrée Strapi dans son état brut (pour l'onglet "Non
 *  comptabilisées"). On la conserve avec son type d'origine pour pouvoir
 *  afficher l'étape bloquante. */
type EntreeEnCour = {
  enregistrement: {
    id: string;
    reference: string;
    dateEntree: string;
    materiel: string;
    categorie: string;
    quantite: number;
    fournisseur: string;
    statutServeur: string;
    statutAffiche: string;
    signatureManquante?: string;
    documents?: Array<{ nom: string; type: string }>;
    signatures?: {
      depositaire?: string;
    };
  };
};

// État d'une ligne affichée dans le registre (écritures validées + sorties).
type LigneRegistre = JournalLigne & {
  /** Identifiant de l'écriture source dans Strapi (pour le détail). */
  sourceId: string;
};

// ---------------------------------------------------------------------------
// Composant
// ---------------------------------------------------------------------------

type ViewMode = "table" | "grid";

// Formatage monétaire français (espaces insécables, 2 décimales max).
const NOMBRE_FR = new Intl.NumberFormat("fr-FR", {
  maximumFractionDigits: 2,
});
const NOMBRE_COMPACT_FR = new Intl.NumberFormat("fr-FR", {
  notation: "compact",
  maximumFractionDigits: 2,
});

/** Montant complet : « 3 337 735 080 Ar » */
function formatAr(valeur: number): string {
  return `${NOMBRE_FR.format(valeur)} Ar`;
}

/** Montant abrégé pour les cartes : « 3,34 Bn Ar » (valeur exacte en infobulle). */
function formatArCompact(valeur: number): string {
  return `${NOMBRE_COMPACT_FR.format(valeur)} Ar`;
}

/** Désignation normalisée (casse, espaces) pour comparer article à article. */
function cleDesignation(valeur?: string | null): string {
  return (valeur ?? "").trim().toLowerCase();
}

/** Erreur d'API affichée à l'utilisateur. */
function libellerEchec(echec: EchecApi): string {
  switch (echec) {
    case "reseau":
      return "Le serveur comptabilité est injoignable. Réessayez dans quelques instants.";
    case "session_absente":
      return "Votre session est expirée. Reconnectez-vous pour consulter le registre.";
    case "session_expiree":
      return "Votre session est expirée. Reconnectez-vous pour consulter le registre.";
    case "acces_refuse":
      return "Votre compte n'a pas accès au registre comptable. Contactez un responsable.";
    default:
      return "Impossible de charger le registre.";
  }
}

/** Étape bloquante pour une entrée non validée. */
function etapeBloquante(enregistrement: EntreeEnCour["enregistrement"]): string {
  const s = enregistrement.statutServeur;
  if (s === "brouillon") {
    return "Brouillon — non soumis au circuit de validation";
  }
  if (s === "en_attente" || s === "verifiee") {
    if (!enregistrement.signatures?.depositaire) {
      return "En attente de signature du Dépositaire";
    }
    return "En attente de finalisation du circuit de validation";
  }
  if (s === "rejetee") {
    return "Entrée rejetée — non comptabilisée";
  }
  return `Statut non traité (${s})`;
}

/** Enumère les raisons pour lesquelles une entrée n'est pas encore comptabilisée. */
function enCour(entree: EntreeEnCour["enregistrement"]): boolean {
  return entree.statutServeur === "brouillon" ||
    entree.statutServeur === "en_attente" ||
    entree.statutServeur === "verifiee" ||
    entree.statutServeur === "rejetee";
}

/** Extrait les pièces justificatives d'une entrée en cours pour affichage. */
function piecesJustificatives(
  docs: Array<{ nom: string; type: string }> | undefined
): string[] {
  if (!docs || docs.length === 0) return [];
  return docs.map((d) => d.nom);
}

export async function photoPourEntreeJournal(
  ligne: JournalLigne
): Promise<string | null> {
  try {
    const entrees = await fetchEntrees();
    if (!entrees) return null;
    const entree = entrees.find((e) => e.id === ligne.sourceId);
    if (!entree) return null;
    const lignes = entree.lignes ?? [];
    const ligneMat =
      lignes.find(
        (l) =>
          cleDesignation(l.designation) === cleDesignation(ligne.designation)
      ) ?? lignes[0];
    const photoLigne = (ligneMat?.photos ?? []).find(Boolean);
    if (photoLigne) return photoLigne;
  } catch {
    // API indisponible : on tente la fiche matériel ci-dessous.
  }
  try {
    const materiaux = await fetchMaterialsOrThrow();
    const materiel = materiaux.find(
      (m) =>
        cleDesignation(m.designation) === cleDesignation(ligne.designation)
    );
    const photoFiche = (materiel?.photos ?? []).find(Boolean);
    if (photoFiche) return photoFiche;
  } catch {
    // Aucune source disponible : pas de photo, sans erreur affichée.
  }
  return null;
}

/** Radix <Select> interdit `value=""` (valeur réservée au placeholder) : un
 *  <SelectItem value=""> fait planter le rendu de la page entière. On utilise
 *  une sentinel, réinterprétée en `undefined` (« toutes les origines »). */
const ORIGINE_TOUTES = "__toutes__";

export function Journal({ role }: { role?: string }) {
  // Le profil « demandeur » n'a pas la permission Strapi d'exporter le registre
  // (réponse 403) : on ne lui propose donc pas les boutons d'export.
  const peutExporter = role !== "demandeur";
  // ---- État de chargement et d'erreur ----
  const [chargement, setChargement] = useState(true);
  const [rafraichissement, setRafraichissement] = useState(false);
  const [derniereSync, setDerniereSync] = useState<Date | null>(null);
  const [erreurApi, setErreurApi] = useState<EchecApi | null>(null);

  // ---- Données réelles ----
  const [entrees, setEntrees] = useState<ReturnType<typeof fetchEntrees>>(null);
  const [sorties, setSorties] = useState<ReturnType<typeof fetchSorties>>(null);

  // ---- Entrées en cours (non validées) ----
  const [entreesEnCour, setEntreesEnCour] = useState<EntreeEnCour[]>([]);

  // ---- Registre calculé ----
  const [registre, setRegistre] = useState<LigneRegistre[]>([]);

  // ---- Interface de recherche / filtrage ----
  const [searchTerm, setSearchTerm] = useState("");
  // ---- Filtres (jamais de filtre sur le statut matériel : les écritures
  //      validées n'ont plus de statut en_stock / distribue / maintenance).
  //      On filtre par date, origine, sens (Entrée/Sortie) et terme de recherche.) ----
  const [filtres, setFiltres] = useState<{
    dateDebut?: string;
    dateFin?: string;
    origine?: string;
    sens?: "Entrée" | "Sortie" | "tout";
  }>({});
  const [showFilters, setShowFilters] = useState(false);

  // ---- Options d'affichage ----
  const [options, setOptions] = useState<{
    trierPar: "date" | "numeroOrdre" | "valeur" | "designation";
    ordreTri: "asc" | "desc";
  }>({
    trierPar: "date",
    ordreTri: "desc",
  });

  const [viewMode, setViewMode] = useState<ViewMode>("table");

  // ---- Détail d'une écriture ----
  const [selectedLine, setSelectedLine] = useState<JournalLigne | null>(null);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [photoDetail, setPhotoDetail] = useState<string | null>(null);
  const [photoChargement, setPhotoChargement] = useState(false);

  // ---- Onglet actif ----
  const [activeTab, setActiveTab] = useState<"registre" | "enoncomptees">(
    "registre"
  );

  // ---------------------------------------------------------------------------
  // Chargement initial des données réelles
  // ---------------------------------------------------------------------------

  // Relecture du registre depuis Strapi (premier chargement et bouton
  // « Rafraîchir »). Un échec affiche un message explicite, jamais de données
  // fictives ; un rafraîchissement silencieux ne masque pas l'écran affiché.
  const monteRef = useRef(true);

  useEffect(() => {
    monteRef.current = true;
    return () => {
      monteRef.current = false;
    };
  }, []);

  const chargerRegistre = useCallback(async (options?: { silencieux?: boolean }) => {
    const silencieux = options?.silencieux === true;
    if (silencieux) setRafraichissement(true);
    else setChargement(true);
    setErreurApi(null);

    try {
      const [entreesResult, sortiesResult] = await Promise.all([
        fetchEntrees(),
        fetchSorties(),
      ]);
      if (!monteRef.current) return;

      if (entreesResult === null || sortiesResult === null) {
        // Une des deux requêtes a échoué : on affiche la cause exacte sans
        // jamais replier sur des données fictives.
        let echec: EchecApi = "reseau";
        if (entreesResult === null) {
          const detail = await fetchEntreesDetail();
          if (!detail.ok) echec = detail.echec;
        }
        if (!monteRef.current) return;
        setErreurApi(echec);
        setEntrees(entreesResult ?? []);
        setSorties(sortiesResult ?? []);
        setRegistre([]);
        setEntreesEnCour([]);
        return;
      }

      setEntrees(entreesResult);
      setSorties(sortiesResult);

      // Déduire les entrées en cours (non validées) pour l'onglet dédié.
      const entreesEnCoursCalculees: EntreeEnCour[] = entreesResult
        .filter((e) => enCour(e))
        .map((e) => ({
          enregistrement: {
            id: e.id,
            reference: e.reference,
            dateEntree: e.dateEntree,
            materiel: e.materiel,
            categorie: e.categorie,
            quantite: e.quantite,
            fournisseur: e.fournisseur,
            statutServeur: e.statutServeur ?? "",
            statutAffiche: e.statut,
            signatureManquante: e.signatures?.depositaire
              ? undefined
              : "depositaire",
            documents: e.documents,
            signatures: e.signatures,
          },
        }));

      setEntreesEnCour(entreesEnCoursCalculees);

      // Construire le registre à partir des entrées validées + sorties
      // comptabilisées (déclenchées par la 3ᵉ signature du chef logistique).
      setRegistre(creerRegistreComptable(entreesResult, sortiesResult));
      setDerniereSync(new Date());
    } catch {
      if (monteRef.current) setErreurApi("reseau");
    } finally {
      if (monteRef.current) {
        setChargement(false);
        setRafraichissement(false);
      }
    }
  }, []);

  useEffect(() => {
    void chargerRegistre();
  }, [chargerRegistre]);

  // ---------------------------------------------------------------------------
  // Détail photo (lancement différé à l'ouverture du modal)
  // ---------------------------------------------------------------------------

  useEffect(() => {
    if (!showDetailsModal || !selectedLine) {
      setPhotoDetail(null);
      setPhotoChargement(false);
      return;
    }

    let actif = true;
    setPhotoDetail(null);
    setPhotoChargement(true);

    photoPourEntreeJournal(selectedLine)
      .then((photo) => {
        if (actif) setPhotoDetail(photo);
      })
      .finally(() => {
        if (actif) setPhotoChargement(false);
      });

    return () => {
      actif = false;
    };
  }, [showDetailsModal, selectedLine]);

  // ---------------------------------------------------------------------------
  // Filtrage et tri du registre (Calculé à chaque changement de critères)
  // ---------------------------------------------------------------------------

  const lignesFiltrées = filtrerLignesJournal(registre, {
    searchTerm: searchTerm || undefined,
    dateDebut: filtres.dateDebut,
    dateFin: filtres.dateFin,
    origine: filtres.origine,
    sens: filtres.sens || "tout",
  });

  const lignesTriees = trierLignesJournal(lignesFiltrées, {
    trierPar: options.trierPar,
    ordreTri: options.ordreTri,
  });

  // ---------------------------------------------------------------------------
  // Pagination du registre — 10 écritures par page
  // ---------------------------------------------------------------------------
  const TAILLE_PAGE = 10;
  const [page, setPage] = useState(1);
  const nombrePages = Math.max(1, Math.ceil(lignesTriees.length / TAILLE_PAGE));
  const pageCourante = Math.min(page, nombrePages);
  const premierIndice = (pageCourante - 1) * TAILLE_PAGE;
  const lignesPage = lignesTriees.slice(
    premierIndice,
    premierIndice + TAILLE_PAGE
  );

  // Tout changement de filtre ou de recherche ramène à la première page.
  useEffect(() => {
    setPage(1);
  }, [
    searchTerm,
    filtres.sens,
    filtres.origine,
    filtres.dateDebut,
    filtres.dateFin,
  ]);

  // Statistiques du registre COMPLET : les cartes de synthèse ne doivent pas
  // changer quand on filtre la liste affichée.
  const statsRegistre = statistiquesRegistre(registre);

  // ---------------------------------------------------------------------------
  // Actions
  // ---------------------------------------------------------------------------

  const handleViewDetails = (ligne: JournalLigne) => {
    setSelectedLine(ligne);
    setShowDetailsModal(true);
  };

  // ---------------------------------------------------------------------------
  // Affichage des statistiques (uniquement sur les données réelles)
  // ---------------------------------------------------------------------------

  const nombreEntrees =
    entrees?.filter((e) => e.statut === "Validée").length ?? 0;
  const nombreSorties =
    sorties?.filter(
      (s) => s.statut === "Validée" || s.statut === "Sortie effectuée"
    ).length ?? 0;

  // ---------------------------------------------------------------------------
  // Exports PDF et Excel — générés par le SERVEUR à partir de la base
  // ---------------------------------------------------------------------------
  const [exportEnCours, setExportEnCours] = useState<
    "pdf" | "excel" | "apercu" | null
  >(null);

  /** Filtres transmis au back : le fichier correspond à ce qui est affiché. */
  const criteresExport = () => ({
    q: searchTerm || undefined,
    sens: filtres.sens && filtres.sens !== "tout" ? filtres.sens : undefined,
    origine: filtres.origine,
    dateDebut: filtres.dateDebut,
    dateFin: filtres.dateFin,
  });

  const messageErreurExport = (erreur: unknown): string => {
    const statut = (erreur as { response?: { status?: number } })?.response
      ?.status;
    if (statut === 401) {
      return "Votre session est expirée. Reconnectez-vous pour exporter le registre.";
    }
    if (statut === 403) {
      return "Votre profil n'a pas accès à l'export du journal comptable.";
    }
    return "Impossible de générer le fichier depuis le serveur. Réessayez dans un instant.";
  };

  const nomFichier = (extension: "pdf" | "xlsx") =>
    `journal-comptable-${new Date().toISOString().slice(0, 10)}.${extension}`;

  const telechargerFichier = (blob: Blob, nom: string) => {
    const url = URL.createObjectURL(blob);
    const lien = document.createElement("a");
    lien.href = url;
    lien.download = nom;
    document.body.appendChild(lien);
    lien.click();
    lien.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  };

  const exporterPDF = async () => {
    setExportEnCours("pdf");
    try {
      const blob = await exporterJournalDepuisServeur("pdf", criteresExport());
      telechargerFichier(blob, nomFichier("pdf"));
      toast.success("PDF du registre exporté (données de la base).");
    } catch (erreur) {
      toast.error(messageErreurExport(erreur));
    } finally {
      setExportEnCours(null);
    }
  };

  const exporterExcel = async () => {
    setExportEnCours("excel");
    try {
      const blob = await exporterJournalDepuisServeur(
        "xlsx",
        criteresExport()
      );
      telechargerFichier(blob, nomFichier("xlsx"));
      toast.success("Classeur Excel exporté (données de la base).");
    } catch (erreur) {
      toast.error(messageErreurExport(erreur));
    } finally {
      setExportEnCours(null);
    }
  };

  /** Aperçu : le PDF du serveur est ouvert dans un nouvel onglet. */
  const voirPDF = async () => {
    setExportEnCours("apercu");
    const fenetre = window.open("", "_blank");
    try {
      const blob = await exporterJournalDepuisServeur("pdf", criteresExport());
      const url = URL.createObjectURL(
        new Blob([blob], { type: "application/pdf" })
      );
      if (fenetre) {
        fenetre.location.href = url;
      } else {
        window.open(url, "_blank", "noopener,noreferrer");
      }
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (erreur) {
      if (fenetre) fenetre.close();
      toast.error(messageErreurExport(erreur));
    } finally {
      setExportEnCours(null);
    }
  };

  // ---------------------------------------------------------------------------
  // Rendu
  // ---------------------------------------------------------------------------

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
      {/* En-tête de page */}
      <header className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0">
          <p className="cm-eyebrow cm-eyebrow-accent mb-2">Comptabilité matière</p>
          <h1 className="cm-title text-3xl sm:text-4xl mb-2">
            Journal de Comptabilité Matière
          </h1>
          <p className="cm-subtitle max-w-3xl">
            Registre officiel des mouvements, alimenté par la base de données :
            entrées validées (3 signatures) et sorties comptabilisées.
          </p>
        </div>
        <div className="flex flex-col items-start gap-2 lg:items-end lg:pt-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="cm-jrn-sync">
              {derniereSync
                ? `Synchronisé à ${derniereSync.toLocaleTimeString("fr-FR", {
                    hour: "2-digit",
                    minute: "2-digit",
                  })}`
                : "Non synchronisé"}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void chargerRegistre({ silencieux: true })}
              disabled={chargement || rafraichissement}
              className="gap-1.5"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  chargement || rafraichissement ? "animate-spin" : ""
                }`}
                aria-hidden
              />
              Rafraîchir
            </Button>
          </div>
          {peutExporter && (
            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => void voirPDF()}
                disabled={chargement || lignesTriees.length === 0}
                title="Ouvrir le PDF du registre dans un nouvel onglet"
                className="gap-1.5"
              >
                <Eye className="h-3.5 w-3.5" aria-hidden />
                Voir PDF
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void exporterPDF()}
                disabled={
                  chargement || exportEnCours === "pdf" || lignesTriees.length === 0
                }
                title="Télécharger le registre affiché en PDF (généré par le serveur)"
                className="gap-1.5"
              >
                <FileDown
                  className={`h-3.5 w-3.5 ${
                    exportEnCours === "pdf" ? "animate-pulse" : ""
                  }`}
                  aria-hidden
                />
                Export PDF
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void exporterExcel()}
                disabled={
                  chargement ||
                  exportEnCours === "excel" ||
                  lignesTriees.length === 0
                }
                title="Télécharger le registre affiché en classeur Excel (.xlsx, généré par le serveur)"
                className="gap-1.5"
              >
                <FileSpreadsheet
                  className={`h-3.5 w-3.5 ${
                    exportEnCours === "excel" ? "animate-pulse" : ""
                  }`}
                  aria-hidden
                />
                Export Excel
              </Button>
            </div>
          )}
        </div>
      </header>

      {/* État de chargement */}
      {chargement && (
        <div className="flex flex-col items-center justify-center gap-3 py-12 text-muted-foreground">
          <BookOpen className="h-10 w-10 animate-pulse opacity-50" />
          <p className="text-sm">Chargement du registre…</p>
        </div>
      )}

      {/* État d'erreur */}
      {!chargement && erreurApi && (
        <Card className="border-red-200 dark:border-red-800 bg-red-50/50 dark:bg-red-900/20">
          <CardContent className="pt-6">
            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-red-800 dark:text-red-300">
                  Impossible de charger le registre
                </p>
                <p className="text-sm text-red-700 dark:text-red-400 mt-1">
                  {libellerEchec(erreurApi)}
                </p>
                <p className="text-xs text-muted-foreground mt-2">
                  Aucune donnée fictive n'est affichée. Recommencez l'action ou
                  contactez un responsable si le problème persiste.
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Indicateurs — calculés sur les écritures réellement comptabilisées */}
      {!chargement && !erreurApi && (
        <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-5">
          {[
            {
              label: "Total Entrées",
              value: NOMBRE_FR.format(nombreEntrees),
              icon: BookOpen,
              accent: "var(--cm-accent)",
              foot: "Écritures validées",
            },
            {
              label: "Total Sorties",
              value: NOMBRE_FR.format(nombreSorties),
              icon: ArrowUpFromLine,
              accent: "var(--cm-danger)",
              foot: "Validées logistique",
            },
            {
              label: "Valeur Totale",
              value: formatArCompact(statsRegistre.totalValeurEntrees),
              title: formatAr(statsRegistre.totalValeurEntrees),
              icon: Euro,
              accent: "var(--cm-success)",
              foot: "Entrées validées",
            },
            {
              label: "Écritures",
              value: NOMBRE_FR.format(registre.length),
              icon: TrendingUp,
              accent: "var(--cm-accent-soft)",
              foot: "Lignes au registre",
            },
            {
              label: "En cours",
              value: NOMBRE_FR.format(entreesEnCour.length),
              icon: AlertTriangle,
              accent: "var(--cm-accent-2)",
              foot: "Non comptabilisées",
            },
          ].map((carte) => {
            const Icon = carte.icon;
            return (
              <div
                key={carte.label}
                className="cm-kpi cm-kpi-compact"
                style={
                  { ["--cm-kpi-accent" as string]: carte.accent } as CSSProperties
                }
              >
                <div className="flex items-start gap-3">
                  <span className="cm-kpi-icon">
                    <Icon className="h-4 w-4" aria-hidden />
                  </span>
                  <div className="cm-kpi-body min-w-0">
                    <span className="cm-metric-label truncate">
                      {carte.label}
                    </span>
                    <span
                      className="cm-kpi-value text-xl"
                      title={carte.title ?? String(carte.value)}
                    >
                      {carte.value}
                    </span>
                    <span className="cm-kpi-foot text-[11px] text-muted-foreground truncate hidden sm:block">
                      {carte.foot}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Onglets : Registre / Non comptabilisées */}
      <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as typeof activeTab)}>
        <TabsList className="h-auto bg-muted/60 p-1 rounded-lg">
          <TabsTrigger
            value="registre"
            className="rounded-md px-3 py-1.5 data-[state=active]:bg-background data-[state=active]:shadow-sm"
          >
            Registre officiel
            <Badge variant="secondary" className="ml-2 px-1.5 py-0 text-[10px]">
              {registre.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger
            value="enoncomptees"
            className="rounded-md px-3 py-1.5 data-[state=active]:bg-background data-[state=active]:shadow-sm"
          >
            Non comptabilisées
            <Badge variant="secondary" className="ml-2 px-1.5 py-0 text-[10px]">
              {entreesEnCour.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        {/* ---- Onglet Registre officiel ---- */}
        <TabsContent value="registre" className="mt-4">
          <Card className="cm-panel">
            <CardHeader>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <CardTitle className="text-lg flex items-center gap-2">
                    <BookOpen className="h-5 w-5 text-primary" aria-hidden />
                    Registre officiel
                  </CardTitle>
                  <CardDescription>
                    Écritures validées et sorties comptabilisées (3ᵉ signature du
                    chef logistique), triées par date de validation (la plus
                    récente en premier).
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant={showFilters ? "default" : "outline"}
                    size="sm"
                    onClick={() => setShowFilters(!showFilters)}
                    aria-expanded={showFilters}
                    aria-controls="journal-filtres-avances"
                  >
                    <Filter className="h-4 w-4 mr-2" aria-hidden />
                    Filtres
                  </Button>
                  <div
                    className="flex items-center gap-1 rounded-lg border border-border p-1"
                    role="group"
                    aria-label="Mode d'affichage du registre"
                  >
                    <button
                      type="button"
                      onClick={() => setViewMode("table")}
                      aria-pressed={viewMode === "table"}
                      aria-label="Afficher le registre en tableau"
                      title="Affichage en tableau"
                      className={`p-2 rounded transition-colors ${
                        viewMode === "table"
                          ? "bg-primary text-primary-foreground"
                          : "hover:bg-muted"
                      }`}
                    >
                      <List className="h-4 w-4" aria-hidden />
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode("grid")}
                      aria-pressed={viewMode === "grid"}
                      aria-label="Afficher le registre en cartes"
                      title="Affichage en cartes"
                      className={`p-2 rounded transition-colors ${
                        viewMode === "grid"
                          ? "bg-primary text-primary-foreground"
                          : "hover:bg-muted"
                      }`}
                    >
                      <Grid3X3 className="h-4 w-4" aria-hidden />
                    </button>
                  </div>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {/* Filtre par sens + recherche */}
              <div className="cm-jrn-toolbar">
                <div
                  className="cm-jrn-pills"
                  role="group"
                  aria-label="Filtrer les écritures par sens"
                >
                  {(
                    [
                      { key: "tout", label: "Toutes" },
                      { key: "Entrée", label: "Entrées" },
                      { key: "Sortie", label: "Sorties" },
                    ] as const
                  ).map((pastille) => {
                    const actif = (filtres.sens ?? "tout") === pastille.key;
                    return (
                      <button
                        key={pastille.key}
                        type="button"
                        aria-pressed={actif}
                        onClick={() => {
                          setFiltres((prev) => ({
                            ...prev,
                            sens: pastille.key === "tout" ? undefined : pastille.key,
                          }));
                        }}
                        className="cm-jrn-pill"
                      >
                        {pastille.label}
                      </button>
                    );
                  })}
                </div>
                <div className="cm-jrn-search">
                  <Search
                    className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground"
                    aria-hidden
                  />
                  <Input
                    aria-label="Rechercher une écriture"
                    placeholder="Rechercher une écriture…"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-10"
                  />
                </div>
              </div>

              {showFilters && (
                <div id="journal-filtres-avances" className="cm-jrn-filterbox">
                  <div>
                    <label
                      className="text-sm font-medium mb-2 block"
                      htmlFor="journal-date-debut"
                    >
                      Date début
                    </label>
                    <Input
                      id="journal-date-debut"
                      type="date"
                      value={filtres.dateDebut || ""}
                      onChange={(e) =>
                        setFiltres((prev) => ({
                          ...prev,
                          dateDebut: e.target.value || undefined,
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label
                      className="text-sm font-medium mb-2 block"
                      htmlFor="journal-date-fin"
                    >
                      Date fin
                    </label>
                    <Input
                      id="journal-date-fin"
                      type="date"
                      value={filtres.dateFin || ""}
                      onChange={(e) =>
                        setFiltres((prev) => ({
                          ...prev,
                          dateFin: e.target.value || undefined,
                        }))
                      }
                    />
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-2 block" id="journal-origine-label">
                      Origine
                    </label>
                    <Select
                      value={filtres.origine || ORIGINE_TOUTES}
                      onValueChange={(value) =>
                        setFiltres((prev) => ({
                          ...prev,
                          origine: value === ORIGINE_TOUTES ? undefined : value,
                        }))
                      }
                    >
                      <SelectTrigger aria-labelledby="journal-origine-label">
                        <SelectValue placeholder="Toutes" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value={ORIGINE_TOUTES}>Toutes</SelectItem>
                        <SelectItem value="fournisseur">Fournisseur</SelectItem>
                        <SelectItem value="donation">Donation</SelectItem>
                        <SelectItem value="retour">Retour</SelectItem>
                        <SelectItem value="transfert">Transfert</SelectItem>
                        <SelectItem value="entreprise">Entreprise</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className="text-sm font-medium mb-2 block" id="journal-sens-label">
                      Sens
                    </label>
                    <Select
                      value={filtres.sens || "tout"}
                      onValueChange={(value) =>
                        setFiltres((prev) => ({
                          ...prev,
                          sens: value as "Entrée" | "Sortie" | "tout",
                        }))
                      }
                    >
                      <SelectTrigger aria-labelledby="journal-sens-label">
                        <SelectValue placeholder="Tous" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="tout">Toutes</SelectItem>
                        <SelectItem value="Entrée">Entrées</SelectItem>
                        <SelectItem value="Sortie">Sorties</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {lignesTriees.length === 0 ? (
                <div className="text-center py-10 text-muted-foreground">
                  <BookOpen className="h-12 w-12 mx-auto mb-4 opacity-40" aria-hidden />
                  <p>
                    {registre.length === 0
                      ? "Aucune écriture validée"
                      : "Aucune écriture ne correspond aux critères sélectionnés"}
                  </p>
                  <p className="text-sm mt-1">
                    {registre.length === 0
                      ? "Les écritures apparaissent dans le registre dès qu'elles sont validées par les 3 signatures."
                      : "Ajustez vos critères de recherche."}
                  </p>
                </div>
              ) : viewMode === "table" ? (
                <div className="cm-jrn-scroll">
                  <table className="cm-jrn-table">
                    <caption className="sr-only">
                      Registre officiel — écritures validées et sorties
                      comptabilisées
                    </caption>
                    <thead>
                      <tr>
                        <th scope="col">N° écriture</th>
                        <th scope="col">Désignation</th>
                        <th scope="col">Type</th>
                        <th scope="col">Pièce jointe</th>
                        <th scope="col">Validation</th>
                        <th scope="col" className="cm-jrn-th-right">
                          Quantité
                        </th>
                        <th scope="col" className="cm-jrn-th-right">
                          Montant
                        </th>
                        <th scope="col" className="cm-jrn-th-right">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {lignesPage.map((ligne) => (
                        <LigneRegistreTable
                          key={ligne.id}
                          ligne={ligne}
                          onViewDetails={handleViewDetails}
                        />
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {lignesPage.map((ligne) => (
                    <LigneRegistreGrid
                      key={ligne.id}
                      ligne={ligne}
                      onViewDetails={handleViewDetails}
                    />
                  ))}
                </div>
              )}

              <div className="cm-jrn-footer">
                <span>
                  {lignesTriees.length === 0
                    ? "Aucune écriture affichée"
                    : `Écritures ${premierIndice + 1} à ${
                        premierIndice + lignesPage.length
                      } sur ${lignesTriees.length} — 10 par page`}
                </span>
                <div className="flex flex-wrap items-center gap-3">
                  <span>
                    Valeur filtrée :{" "}
                    <strong>
                      {formatAr(lignesTriees.reduce((s, l) => s + l.montant, 0))}
                    </strong>
                  </span>
                  {nombrePages > 1 && (
                    <nav
                      className="cm-jrn-pager"
                      aria-label="Pagination du registre"
                    >
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setPage((precedente) => Math.max(1, precedente - 1))
                        }
                        disabled={pageCourante === 1}
                        aria-label="Page précédente du registre"
                      >
                        Précédent
                      </Button>
                      <span className="cm-jrn-pager-label">
                        Page <strong>{pageCourante}</strong> sur {nombrePages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setPage((precedente) =>
                            Math.min(nombrePages, precedente + 1)
                          )
                        }
                        disabled={pageCourante === nombrePages}
                        aria-label="Page suivante du registre"
                      >
                        Suivant
                      </Button>
                    </nav>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---- Onglet Non comptabilisées ---- */}
        <TabsContent value="enoncomptees" className="mt-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                Non comptabilisées
              </CardTitle>
              <CardDescription>
                Entrées en cours de validation (brouillon, en attente, vérifiée ou
                rejetée). Elles ne comptent pas dans les statistiques ni les
                totaux du registre.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {entreesEnCour.length === 0 ? (
                <div className="text-center py-8 text-muted-foreground">
                  <Package className="h-12 w-12 mx-auto mb-4 opacity-50" />
                  <p>Aucune écriture en cours</p>
                  <p className="text-sm">
                    Toutes les entrées ont été comptabilisées ou n'existent pas.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {entreesEnCour.map(({ enregistrement }) => (
                    <div
                      key={enregistrement.id}
                      className="border rounded-lg p-4 bg-amber-50/30 dark:bg-amber-900/10 border-amber-200 dark:border-amber-800"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <Badge variant="outline" className="font-mono text-amber-700 border-amber-300 dark:text-amber-400 dark:border-amber-700">
                              {enregistrement.reference}
                            </Badge>
                            <Badge
                              variant="outline"
                              className="text-amber-700 border-amber-300 dark:text-amber-400 dark:border-amber-700"
                            >
                              {enregistrement.statutAffiche}
                            </Badge>
                          </div>
                          <h3 className="font-medium">
                            {enregistrement.materiel}
                          </h3>
                          <div className="text-sm text-muted-foreground mt-1">
                            <p>
                              Fournisseur : {enregistrement.fournisseur}
                            </p>
                            <p>
                              Quantité : {enregistrement.quantite} unité(s)
                            </p>
                            {piecesJustificatives(enregistrement.documents).length > 0 && (
                              <p>
                                Pièce(s) :{" "}
                                {piecesJustificatives(
                                  enregistrement.documents
                                ).join(", ")}
                              </p>
                            )}
                          </div>
                        </div>
                        <div className="text-sm">
                          <span className="text-muted-foreground">
                            Blocage :{" "}
                          </span>
                          <span className="font-medium text-amber-700 dark:text-amber-400">
                            {etapeBloquante(enregistrement)}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Détails d'une ligne */}
      {selectedLine && (
        <Dialog open={showDetailsModal} onOpenChange={setShowDetailsModal}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Détails de l'écriture</DialogTitle>
              <DialogDescription>
                {selectedLine.sens} n° {selectedLine.numeroOrdre} —{" "}
                {selectedLine.designation}
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-6">
              {/* Photo */}
              <div className="flex items-start gap-4">
                <MaterialPhoto
                  photo={photoDetail}
                  designation={selectedLine.designation}
                  alt={`Photo — ${selectedLine.designation}`}
                  className="h-24 w-24 rounded-lg object-cover border border-border flex-shrink-0"
                />
                <div className="text-sm">
                  <p className="font-medium mb-1">Photo</p>
                  {photoChargement ? (
                    <p className="text-muted-foreground">
                      Chargement de la photo…
                    </p>
                  ) : photoDetail ? (
                    <p className="text-muted-foreground">
                      Photo de contrôle du magasinier ou photo de référence de
                      la fiche matériel.
                    </p>
                  ) : (
                    <p className="text-muted-foreground">
                      Aucune photo enregistrée pour cet article.
                    </p>
                  )}
                </div>
              </div>

              {/* Informations générales */}
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Numéro d'ordre
                  </label>
                  <p className="font-mono">{selectedLine.numeroOrdre}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Référence
                  </label>
                  <p className="font-mono">{selectedLine.reference}</p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Date de validation
                  </label>
                  <p>
                    {new Date(selectedLine.dateValidation).toLocaleDateString(
                      "fr-FR"
                    )}
                  </p>
                </div>
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Sens
                  </label>
                  <p>{selectedLine.sens}</p>
                </div>
              </div>

              {/* Fournisseur / Origine */}
              <div>
                <h4 className="font-medium mb-3">Origine</h4>
                <div className="bg-muted/20 p-4 rounded-lg space-y-2">
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">
                      Fournisseur / Émetteur :
                    </span>
                    <p>{selectedLine.fournisseur}</p>
                  </div>
                  <div>
                    <span className="text-sm font-medium text-muted-foreground">
                      Origine :
                    </span>
                    <Badge variant="secondary">{selectedLine.origine}</Badge>
                  </div>
                </div>
              </div>

              {/* Nomenclature et classification */}
              <div>
                <h4 className="font-medium mb-3">Classification</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">
                      Numéro nomenclature
                    </label>
                    <p className="font-mono">
                      {selectedLine.numeroNomenclature || "—"}
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">
                      Espèce
                    </label>
                    <p>{selectedLine.espece || "—"}</p>
                  </div>
                </div>
                <div className="mt-3">
                  <label className="text-sm font-medium text-muted-foreground">
                    Désignation
                  </label>
                  <p>{selectedLine.designation}</p>
                </div>
              </div>

              {/* Quantité et valeur */}
              <div>
                <h4 className="font-medium mb-3">Valorisation</h4>
                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">
                      Quantité
                    </label>
                    <p className="text-lg font-semibold">
                      {selectedLine.quantite} unité(s)
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">
                      Prix unitaire
                    </label>
                    <p className="text-lg font-semibold">
                      {formatAr(selectedLine.prixUnitaire)}
                    </p>
                  </div>
                  <div>
                    <label className="text-sm font-medium text-muted-foreground">
                      Montant
                    </label>
                    <p className="text-lg font-bold text-primary">
                      {formatAr(selectedLine.montant)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Pièce justificative */}
              <div>
                <h4 className="font-medium mb-3">Pièce justificative</h4>
                {selectedLine.pieceJustificative ? (
                  <p>{selectedLine.pieceJustificative}</p>
                ) : (
                  <Badge
                    variant="outline"
                    className="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400"
                  >
                    Sans pièce justificative
                  </Badge>
                )}
              </div>

              {/* Observations */}
              {selectedLine.observations && (
                <div>
                  <label className="text-sm font-medium text-muted-foreground">
                    Observations
                  </label>
                  <p className="mt-1 text-sm bg-muted/20 p-3 rounded">
                    {selectedLine.observations}
                  </p>
                </div>
              )}

              {/* Métadonnées */}
              <div className="border-t pt-4">
                <div className="text-sm text-muted-foreground">
                  <p>
                    Écriture source : {selectedLine.sourceId}
                  </p>
                </div>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sous-composants d'affichage (table / grid)
// ---------------------------------------------------------------------------

/** Ordre d'entrée PDF d'une écriture : relu depuis la base avant génération.
 *  Accessible au comptable depuis le registre (il ne passe pas par l'écran
 *  « Arrivée matériel »). */
async function exporterOrdreEntreePdf(sourceId: string): Promise<void> {
  try {
    const entree = await fetchEntreeParId(sourceId);
    await genererPdfOrdreEntree(construireOrdreEntree(entree));
    toast.success(`Ordre d'entrée ${entree.reference} exporté en PDF`);
  } catch {
    toast.error("Impossible de générer l'Ordre d'entrée en PDF.");
  }
}

function BoutonOrdreEntreePdf({
  ligne,
  pleineLargeur = false,
  compact = false,
}: {
  ligne: JournalLigne;
  pleineLargeur?: boolean;
  compact?: boolean;
}) {
  if (ligne.sens !== "Entrée" || !ligne.sourceId) return null;
  return (
    <Button
      variant="outline"
      size="sm"
      onClick={() => void exporterOrdreEntreePdf(ligne.sourceId)}
      className={
        pleineLargeur
          ? "w-full gap-1.5"
          : compact
            ? "cm-jrn-btn gap-1.5"
            : "gap-1.5"
      }
      title="Télécharger l'Ordre d'entrée de cette écriture en PDF"
      aria-label={
        compact ? "Télécharger l'Ordre d'entrée en PDF" : undefined
      }
    >
      <FileDown className="h-3.5 w-3.5" aria-hidden />
      {compact ? null : "Ordre d'entrée PDF"}
    </Button>
  );
}

function LigneRegistreTable({
  ligne,
  onViewDetails,
}: {
  ligne: JournalLigne;
  onViewDetails: (ligne: JournalLigne) => void;
}) {
  const estEntree = ligne.sens === "Entrée";
  return (
    <tr>
      <td>
        <span className="cm-jrn-code">{ligne.numeroOrdre}</span>
        <span className="cm-jrn-sub">
          {ligne.numeroNomenclature || "Sans nomenclature"}
        </span>
      </td>
      <td>
        <span className="cm-jrn-desc" title={ligne.designation}>
          {ligne.designation}
        </span>
        <span className="cm-jrn-sub" title={ligne.fournisseur}>
          P.U. {formatAr(ligne.prixUnitaire)} · {ligne.fournisseur}
        </span>
      </td>
      <td>
        <div className="cm-jrn-tags">
          <span
            className={`cm-jrn-tag ${
              estEntree ? "cm-jrn-tag-entree" : "cm-jrn-tag-sortie"
            }`}
          >
            {ligne.sens}
          </span>
          <span className="cm-jrn-tag cm-jrn-tag-neutral">{ligne.origine}</span>
        </div>
      </td>
      <td>
        {ligne.pieceJustificative ? (
          <span className="cm-jrn-code">{ligne.pieceJustificative}</span>
        ) : (
          <span className="cm-jrn-sub">—</span>
        )}
      </td>
      <td className="cm-jrn-num">
        {new Date(ligne.dateValidation).toLocaleDateString("fr-FR")}
      </td>
      <td className="cm-jrn-right">
        <span className="cm-jrn-num">{ligne.quantite}</span>
        <span className="cm-jrn-sub">unité(s)</span>
      </td>
      <td className="cm-jrn-amount">{formatAr(ligne.montant)}</td>
      <td>
        <div className="cm-jrn-actions">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onViewDetails(ligne)}
            className="cm-jrn-btn gap-1.5"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden />
            Détails
          </Button>
          <BoutonOrdreEntreePdf ligne={ligne} compact />
          {/* Consultation seule : une écriture validée est figée. */}
          <Button
            variant="outline"
            size="sm"
            disabled
            title="Cette écriture est figée ; elle ne peut pas être modifiée"
            className="cm-jrn-btn opacity-50 cursor-not-allowed gap-1.5"
          >
            <Edit className="h-3.5 w-3.5" aria-hidden />
            Modifier
          </Button>
        </div>
      </td>
    </tr>
  );
}

function LigneRegistreGrid({
  ligne,
  onViewDetails,
}: {
  ligne: JournalLigne;
  onViewDetails: (ligne: JournalLigne) => void;
}) {
  return (
    <Card className="hover:shadow-md transition-shadow">
      <CardContent className="p-4 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant="outline" className="font-mono">
              {ligne.numeroOrdre}
            </Badge>
            <span
              className={`cm-jrn-tag ${
                ligne.sens === "Entrée" ? "cm-jrn-tag-entree" : "cm-jrn-tag-sortie"
              }`}
            >
              {ligne.sens}
            </span>
            <span className="cm-jrn-tag cm-jrn-tag-neutral">
              {ligne.origine}
            </span>
          </div>
        </div>

        <div>
          <h3 className="font-medium mb-2 line-clamp-2">
            {ligne.designation}
          </h3>
          <div className="text-sm text-muted-foreground">
            <p>Nomenclature : {ligne.numeroNomenclature || "—"}</p>
            <p>Espèce : {ligne.espece || "—"}</p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Fournisseur :</span>
            <span className="truncate ml-2">{ligne.fournisseur}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Validation :</span>
            <span>
              {new Date(ligne.dateValidation).toLocaleDateString("fr-FR")}
            </span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-muted-foreground">Quantité :</span>
            <span className="font-medium">
              {ligne.quantite} unité(s)
            </span>
          </div>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Montant :</span>
            <span className="cm-jrn-amount">{formatAr(ligne.montant)}</span>
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onViewDetails(ligne)}
            className="flex-1 gap-1.5"
          >
            <Eye className="h-3.5 w-3.5" />
            Détails
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled
            title="Cette écriture est figée ; elle ne peut pas être modifiée"
            className="opacity-50 cursor-not-allowed"
          >
            <Edit className="h-3.5 w-3.5" />
          </Button>
        </div>
        <BoutonOrdreEntreePdf ligne={ligne} pleineLargeur />
      </CardContent>
    </Card>
  );
}
