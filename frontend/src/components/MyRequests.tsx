import { useEffect, useMemo, useState } from "react";
import { AideAction } from "./AideAction";
import {
  Clipboard,
  Plus,
  Search,
  SlidersHorizontal,
  Eye,
  X,
  Check,
  Clock,
  Package,
  ArrowRight,
  History,
  Inbox,
  Send,
  Save,
  RotateCcw,
  XCircle,
  FileText,
  FileDown,
  FileSpreadsheet,
} from "lucide-react";
import { toast } from "sonner";
import { User } from "../App";
import {
  DemandeRecord,
  DemandeLigne,
  PrioriteDemande,
  STATUTS_DEMANDE,
  PRIORITES_DEMANDE,
  getDemandesForUser,
  getAllDemandes,
  getStatsDemandes,
  getTimelineDemande,
  getSortieOfDemande,
  nextDemandeReference,
  persistDemande,
  fetchDemandes,
  fetchDemandesDetail,
  statutDemandeBadge,
  prioriteDemandeBadge,
  formatDateCourt,
  materielsDemande,
  quantiteDemande,
  splitDepartementDemandeur,
} from "../lib/demandes";
import { Message } from "./ui/message";
import { useMaterialsLive } from "../lib/useMaterialsLive";
import { genererExcelDemande, genererPdfDemande } from "../lib/demandeDocument";
import type { MaterialOption } from "../lib/api";

interface MyRequestsProps {
  user?: User;
  /** Ouvre directement le détail (lien « Demande associée » venu de Sorties) */
  detailRequestId?: number;
  onDetailConsumed?: () => void;
  /** Ouvre directement le détail ciblé depuis une notification de la cloche. */
  demandeCibleId?: string;
  onDemandeCibleConsumed?: () => void;
}

type FormStep = "form" | "resume";

const EMPTY_LIGNE: DemandeLigne = {
  categorie: "",
  materiel: "",
  quantite: 1,
  motif: "",
  detenteur: "",
  materielDocumentId: undefined,
};

/**
 * Libellé « Nom, Fonction » recopié dans la colonne Détenteur des lignes
 * quand le détenteur global est renseigné.
 */
function composerDetenteur(d: { nom: string; fonction: string }): string {
  return [d.nom.trim(), d.fonction.trim()].filter(Boolean).join(", ");
}

/**
 * Extrait le message d'erreur renvoyé par l'API Strapi.
 *
 * Une erreur HTTP porte un message métier (« Stock insuffisant pour … ») :
 * il doit être AFFICHÉ à l'écran, jamais avalé.
 */
function messageErreurApi(erreur: unknown): string {
  const e = erreur as {
    response?: { data?: { error?: { message?: string } } };
    message?: string;
  };
  return (
    e?.response?.data?.error?.message ||
    e?.message ||
    "La demande n'a pas pu être enregistrée."
  );
}

/** Une erreur SANS réponse HTTP = backend injoignable (pas un refus métier). */
function estErreurReseau(erreur: unknown): boolean {
  const e = erreur as { response?: unknown };
  return !e?.response;
}

function splitNomPrenom(name?: string): { nom: string; prenom: string } {
  const parts = (name || "").trim().split(/\s+/);
  if (parts.length <= 1) return { nom: parts[0] || "—", prenom: "—" };
  return { nom: parts[0], prenom: parts.slice(1).join(" ") };
}

export function MyRequests({
  user,
  detailRequestId,
  onDetailConsumed,
  demandeCibleId,
  onDemandeCibleConsumed,
}: MyRequestsProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [searchOpen, setSearchOpen] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("Tous");
  const [priorityFilter, setPriorityFilter] = useState("Toutes");
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // Données : API Strapi si elle répond, sinon repli sur les données locales
  const [apiDemandes, setApiDemandes] = useState<DemandeRecord[] | null>(null);
  const [localVersion, setLocalVersion] = useState(0);
  const [dataOrigin, setDataOrigin] = useState<"chargement" | "api" | "local">(
    "chargement"
  );
  // Cause exacte du repli local (session expirée, droits insuffisants,
  // backend injoignable…) : sans elle, l'utilisateur ne sait pas pourquoi
  // la liste affichée n'est pas celle de la base.
  const [origineDetail, setOrigineDetail] = useState<string | null>(null);

  // Formulaire nouvelle demande
  const [showForm, setShowForm] = useState(false);
  const [formStep, setFormStep] = useState<FormStep>("form");
  const [lignes, setLignes] = useState<DemandeLigne[]>([{ ...EMPTY_LIGNE }]);
  const [priorite, setPriorite] = useState<PrioriteDemande>("Normal");
  const [observation, setObservation] = useState("");
  // Détenteur du matériel : nom, fonction, IM et port (facultatifs, saisis
  // dans le formulaire et enregistrés sur la demande).
  const [detenteur, setDetenteur] = useState({
    nom: "",
    fonction: "",
    im: "",
    port: "",
  });
  const [formError, setFormError] = useState<string | null>(null);
  const [formWarning, setFormWarning] = useState<string | null>(null);

  // Étape 1 : le matériel proposé vient du STOCK RÉEL (fiches `material`),
  // jamais d'une liste de démonstration ni d'une saisie libre.
  const {
    materials,
    isLoading: stockEnCours,
    isInitialError: stockIndisponible,
    messageErreur: stockErreur,
  } = useMaterialsLive();

  const stockDisponible = useMemo(
    () =>
      materials.filter(
        (m: MaterialOption) =>
          m.statut !== "reforme" &&
          m.statut !== "sortie" &&
          (m.quantiteStock ?? 0) > 0
      ),
    [materials]
  );

  // Détail / timeline
  const [detailDemande, setDetailDemande] = useState<DemandeRecord | null>(null);
  const [exportDemandeEnCours, setExportDemandeEnCours] = useState<
    "pdf" | "apercu" | "excel" | null
  >(null);

  useEffect(() => {
    let cancelled = false;
    fetchDemandesDetail().then((resultat) => {
      if (cancelled) return;
      if (resultat.ok) {
        // Le serveur a RÉPONDU : c'est la base qui fait foi, y compris quand
        // elle ne contient aucune demande pour ce profil (`[]`).
        setApiDemandes(resultat.demandes);
        setDataOrigin("api");
        setOrigineDetail(null);
        return;
      }
      // ÉCHEC : repli sur les données locales, et la CAUSE est affichée.
      setApiDemandes(null);
      setDataOrigin("local");
      setOrigineDetail(
        {
          session_absente:
            "Aucune session serveur : reconnectez-vous pour lire vos demandes en base.",
          session_expiree:
            "Session expirée : reconnectez-vous pour lire vos demandes en base.",
          acces_refuse:
            "Votre rôle ne permet pas de lire les demandes : la liste affichée est locale.",
          reseau:
            "Backend injoignable : la liste affichée est locale, pas celle de la base.",
        }[resultat.echec] ?? null
      );
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Demandes du profil connecté
  const demandes = useMemo(() => {
    // Données lues sur le SERVEUR : le filtrage par profil est déjà fait côté
    // serveur (le contrôleur ne renvoie que les demandes de l'utilisateur
    // connecté). Le RE-filtrer ici vidait le tableau : le serveur ne renvoie
    // pas la relation `demandeur` (le sanitizer la retire) et les libellés
    // de direction sont les NOMS COMPLETS (« Direction des Ressources
    // Humaines ») alors que le compte porte l'abréviation (« DRH »).
    if (apiDemandes) return apiDemandes;
    // Repli LOCAL (serveur injoignable) : ces données n'ont pas été
    // filtrées par le serveur, le filtrage par périmètre reste nécessaire.
    const source = getDemandesForUser(user);
    if (!user) return source;
    if (user.role !== "demandeur") return source;
    const { direction, service } = splitDepartementDemandeur(
      user.department || ""
    );
    const orgaMatch = (d: DemandeRecord) =>
      (user.name && d.demandeur === user.name) ||
      (direction &&
        d.direction.toLowerCase().includes(direction.toLowerCase())) ||
      (service && d.service.toLowerCase().includes(service.toLowerCase()));
    return source.filter(orgaMatch);
  }, [apiDemandes, user, localVersion]);

  // Ouverture automatique du détail (lien « Demande associée » depuis Sorties)
  useEffect(() => {
    if (!detailRequestId) return;
    const target = demandes.find((d) => d.id === detailRequestId);
    if (target) setDetailDemande(target);
    onDetailConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detailRequestId]);

  useEffect(() => {
    if (!demandeCibleId || dataOrigin === "chargement") return;
    const target = demandes.find((d) => d.documentId === demandeCibleId);
    if (target) setDetailDemande(target);
    onDemandeCibleConsumed?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [demandeCibleId, demandes, dataOrigin]);

  const stats = getStatsDemandes(demandes);

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return demandes.filter((d) => {
      const matchesSearch =
        !term ||
        d.reference.toLowerCase().includes(term) ||
        materielsDemande(d).toLowerCase().includes(term) ||
        d.demandeur.toLowerCase().includes(term) ||
        d.service.toLowerCase().includes(term) ||
        d.direction.toLowerCase().includes(term) ||
        (d.motif || "").toLowerCase().includes(term);
      const matchesStatus =
        statusFilter === "Tous" || d.statut === statusFilter;
      const matchesPriority =
        priorityFilter === "Toutes" || d.priorite === priorityFilter;
      return matchesSearch && matchesStatus && matchesPriority;
    });
  }, [demandes, searchTerm, statusFilter, priorityFilter]);

  const resetFilters = () => {
    setSearchTerm("");
    setStatusFilter("Tous");
    setPriorityFilter("Toutes");
  };

  const openForm = () => {
    setLignes([{ ...EMPTY_LIGNE }]);
    setPriorite("Normal");
    setObservation("");
    setDetenteur({ nom: "", fonction: "", im: "", port: "" });
    setFormError(null);
    setFormWarning(null);
    setFormStep("form");
    setShowForm(true);
  };

  const addLigne = () =>
    setLignes((prev) => [
      ...prev,
      // Une nouvelle ligne hérite du détenteur déjà saisi en en-tête.
      { ...EMPTY_LIGNE, detenteur: composerDetenteur(detenteur) },
    ]);

  /**
   * Détenteur de l'en-tête → colonne « Détenteur » des lignes.
   * Les lignes vides (ou encore synchronisées avec l'en-tête) suivent la
   * saisie ; une valeur tapée manuellement sur une ligne est conservée.
   */
  const mettreAJourDetenteur = (
    champ: "nom" | "fonction" | "im" | "port",
    valeur: string
  ) => {
    const avant = composerDetenteur(detenteur);
    const suivant = { ...detenteur, [champ]: valeur };
    const apres = composerDetenteur(suivant);
    setDetenteur(suivant);
    setLignes((prev) =>
      prev.map((ligne) =>
        !ligne.detenteur || ligne.detenteur === avant
          ? { ...ligne, detenteur: apres }
          : ligne
      )
    );
  };

  const updateLigne = (index: number, patch: Partial<DemandeLigne>) =>
    setLignes((prev) =>
      prev.map((ligne, i) => (i === index ? { ...ligne, ...patch } : ligne))
    );

  const removeLigne = (index: number) =>
    setLignes((prev) =>
      prev.length > 1 ? prev.filter((_, i) => i !== index) : prev
    );

  /** Sélectionne une fiche du STOCK : la ligne porte son `documentId`. */
  const choisirMateriel = (index: number, documentId: string) => {
    const materiel = stockDisponible.find((m) => m.documentId === documentId);
    updateLigne(index, {
      materielDocumentId: documentId || undefined,
      materiel: materiel?.designation || "",
      categorie: materiel?.categorie || "",
    });
  };

  /** Quantité maximale proposée : le stock disponible de la fiche choisie. */
  const stockDeLaLigne = (ligne: DemandeLigne): number | undefined =>
    stockDisponible.find((m) => m.documentId === ligne.materielDocumentId)
      ?.quantiteStock;

  const validateForm = (): boolean => {
    // Étape 1 : une ligne valide pointe une FICHE DE STOCK (jamais un texte
    // libre) et demande une quantité entière supérieure à zéro.
    const valides = lignes.filter(
      (l) => l.materielDocumentId && Number(l.quantite) > 0
    );
    if (valides.length === 0) {
      setFormError(
        "Choisissez au moins un matériel du stock avec une quantité valide."
      );
      return false;
    }
    setFormError(null);
    return true;
  };

  const goToResume = () => {
    if (validateForm()) setFormStep("resume");
  };

  /**
   * Crée la demande (envoi ou brouillon).
   *
   * Étape 1 : TOUTES les lignes partent dans UNE SEULE requête
   * (`data.lignes`), chaque ligne pointant une fiche du stock réel. La
   * direction, le service, la référence et la possession sont calculés par le
   * SERVEUR : l'écran ne les envoie jamais.
   */
  const submitDemande = async (statut: "Brouillon" | "En attente") => {
    if (!validateForm()) return;

    const all = getAllDemandes();
    const reference = nextDemandeReference(all);
    const orga = splitDepartementDemandeur(user?.department || "");
    const today = new Date().toISOString().slice(0, 10);
    const id = Math.max(0, ...all.map((d) => d.id)) + 1;
    const lignesValidées = lignes.filter(
      (l) => l.materielDocumentId && Number(l.quantite) > 0
    );

    const record: DemandeRecord = {
      id,
      reference,
      date: today,
      dateEnvoi: statut === "En attente" ? today : undefined,
      lignes: lignesValidées.map((l) => ({ ...l, quantite: Number(l.quantite) })),
      priorite,
      statut,
      observation: observation.trim() || undefined,
      direction: orga.direction,
      service: orga.service,
      demandeur: user?.name || "Demandeur",
      fonction: "Fonction non renseignée",
      detenteurNom: detenteur.nom.trim() || undefined,
      detenteurFonction: detenteur.fonction.trim() || undefined,
      detenteurIm: detenteur.im.trim() || undefined,
      detenteurPort: detenteur.port.trim() || undefined,
    };

    setFormError(null);
    setFormWarning(null);

    try {
      const { api } = await import("../lib/api");
      const reponse = await api.post("/api/demandes", {
        data: {
          type: "sortie",
          priorite:
            priorite === "Urgent"
              ? "urgent"
              : priorite === "Critique"
              ? "critique"
              : "normal",
          statut: statut === "Brouillon" ? "brouillon" : "en_attente",
          date_demande: today,
          date_envoi: statut === "En attente" ? today : undefined,
          motif: observation.trim() || undefined,
          // Détenteur du matériel : saisi par le demandeur (facultatif).
          detenteur_nom: detenteur.nom.trim() || undefined,
          detenteur_fonction: detenteur.fonction.trim() || undefined,
          detenteur_im: detenteur.im.trim() || undefined,
          detenteur_port: detenteur.port.trim() || undefined,
          // Lignes : le matériel du STOCK RÉEL (documentId), la quantité, le
          // motif, le détenteur. C'est le SEUL contenu propre à la demande.
          lignes: lignesValidées.map((ligne) => ({
            materiel: ligne.materielDocumentId,
            quantite: Number(ligne.quantite),
            motif: ligne.motif.trim() || undefined,
            detenteur: ligne.detenteur?.trim() || undefined,
          })),
        },
      });

      // La demande est enregistrée : on relit la liste depuis le serveur.
      const rows = await fetchDemandes();
      if (rows) {
        setApiDemandes(rows);
        setDataOrigin("api");
        setOrigineDetail(null);
      }
      const referenceServeur = reponse?.data?.data?.reference as
        | string
        | undefined;
      setSuccessMessage(
        statut === "Brouillon"
          ? `Demande ${referenceServeur || reference} enregistrée comme brouillon.`
          : `Demande ${
              referenceServeur || reference
            } envoyée — statut « En attente » de validation.`
      );
      setTimeout(() => setSuccessMessage(null), 5000);
      setShowForm(false);
      setFormStep("form");
    } catch (erreur) {
      // REFUS du serveur (400/403) : le message métier est AFFICHÉ, aucune
      // demande n'est enregistrée, le formulaire reste ouvert pour corriger.
      if (!estErreurReseau(erreur)) {
        setFormError(messageErreurApi(erreur));
        return;
      }
      // Backend INJOIGNABLE (pas de réponse HTTP) : repli local, mais
      // l'écran le dit — un échec n'est jamais présenté comme une réussite.
      persistDemande(record);
      setLocalVersion((v) => v + 1);
      setFormWarning(
        "Backend injoignable : la demande a été enregistrée localement, " +
          "mais elle n'est pas encore connue du serveur."
      );
    }
  };

  /** Exports de la fiche affichée : PDF (téléchargement ou aperçu) / Excel. */
  const exporterDemande = async (action: "pdf" | "apercu" | "excel") => {
    if (!detailDemande || exportDemandeEnCours) return;
    setExportDemandeEnCours(action);
    try {
      if (action === "excel") {
        await genererExcelDemande(detailDemande);
        toast.success("Classeur Excel de la demande exporté");
      } else {
        genererPdfDemande(detailDemande, action === "apercu" ? "preview" : "download");
        toast.success(
          action === "apercu"
            ? "PDF de la demande ouvert dans un nouvel onglet"
            : "PDF de la demande exporté"
        );
      }
    } catch {
      toast.error("Impossible de générer le document de la demande.");
    } finally {
      setExportDemandeEnCours(null);
    }
  };

  const statCards = [
    {
      label: "Mes demandes",
      value: stats.total,
      icon: Clipboard,
      iconClass:
        "bg-blue-100 text-blue-600 rounded-lg dark:bg-blue-900/30 dark:text-blue-400",
    },
    {
      label: "En attente",
      value: stats.enAttente,
      icon: Clock,
      iconClass:
        "bg-orange-100 text-orange-600 rounded-lg dark:bg-orange-900/30 dark:text-orange-400",
    },
    {
      label: "Validées",
      value: stats.validees,
      icon: Check,
      iconClass:
        "bg-green-100 text-green-600 rounded-lg dark:bg-green-900/30 dark:text-green-400",
    },
    {
      label: "Refusées",
      value: stats.refusees,
      icon: X,
      iconClass:
        "bg-red-100 text-red-600 rounded-lg dark:bg-red-900/30 dark:text-red-400",
    },
  ];

  const { nom, prenom } = splitNomPrenom(user?.name);
  const orgaProfil = splitDepartementDemandeur(user?.department || "");

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
      {/* Message de succès */}
      {successMessage && (
        <Message variant="success">{successMessage}</Message>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl tracking-tight mb-2 text-foreground">
            Mes demandes
          </h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            Créez et suivez vos demandes de matériels
          </p>
          <div className="mt-1 text-xs text-muted-foreground">
            {dataOrigin === "chargement" && "Connexion au serveur..."}
            {dataOrigin === "api" && "Source : API Strapi (backend en ligne)"}
            {dataOrigin === "local" &&
              (origineDetail ??
                "Source : données locales (backend injoignable ou non connecté)")}
          </div>
        </div>
        <button
          onClick={openForm}
          data-guide="demande-creer"
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm"
        >
          <Plus className="h-4 w-4" />
          Nouvelle demande
        </button>
        <AideAction code="demande.creer" />
      </div>

      {/* Bandeau rôle */}
      <Message variant="info" size="sm" icon={Inbox}>
        Vous créez, modifiez (brouillon) et annulez vos demandes : la validation
        appartient aux responsables habilités.
      </Message>

      {/* Indicateurs */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="cm-panel cm-panel-solid rounded-lg p-4"
            >
              <div className="flex items-center gap-3">
                <Icon className={`h-8 w-8 p-2 ${card.iconClass}`} />
                <div>
                  <div className="text-xs sm:text-sm text-muted-foreground">
                    {card.label}
                  </div>
                  <div className="text-lg sm:text-xl text-card-foreground">
                    {card.value}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Recherche */}
      {searchOpen && (
        <div className="cm-panel cm-panel-solid rounded-lg p-4 sm:p-6">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Rechercher par référence, matériel, catégorie, service, direction, motif..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring focus:border-transparent text-sm"
            />
          </div>
        </div>
      )}

      {/* Filtres */}
      <div className="cm-panel cm-panel-solid rounded-lg p-4 sm:p-6">
        <div className="flex flex-col sm:flex-row gap-3 sm:gap-4 sm:items-end">
          <button
            onClick={() => setSearchOpen((v) => !v)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-colors ${
              searchOpen
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-background hover:bg-accent hover:text-accent-foreground"
            }`}
          >
            <Search className="h-4 w-4" />
            Recherche
          </button>
          <button
            onClick={() => setFiltersOpen((v) => !v)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-colors ${
              filtersOpen
                ? "bg-primary text-primary-foreground"
                : "border border-border bg-background hover:bg-accent hover:text-accent-foreground"
            }`}
          >
            <SlidersHorizontal className="h-4 w-4" />
            Filtres
          </button>

          {filtersOpen && (
            <div className="grid gap-3 sm:grid-cols-3 flex-1">
              <div>
                <label className="block text-xs text-muted-foreground mb-1">
                  Statut
                </label>
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm focus:ring-2 focus:ring-ring"
                >
                  <option value="Tous">Tous les statuts</option>
                  {STATUTS_DEMANDE.map((statut) => (
                    <option key={statut} value={statut}>
                      {statut}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">
                  Priorité
                </label>
                <select
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm focus:ring-2 focus:ring-ring"
                >
                  <option value="Toutes">Toutes les priorités</option>
                  {PRIORITES_DEMANDE.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex items-end">
                <button
                  onClick={resetFilters}
                  className="inline-flex items-center gap-2 px-3 py-2 border border-border rounded-lg text-sm text-muted-foreground hover:bg-muted transition-colors"
                >
                  <RotateCcw className="h-4 w-4" />
                  Réinitialiser
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Tableau */}
      <div className="cm-panel cm-panel-solid rounded-lg">
        <div className="p-4 sm:p-6 border-b border-border">
          <h3 className="text-lg text-card-foreground">
            Liste de mes demandes ({filtered.length})
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            Demande → Validation → Préparation → Sortie → Traçabilité
          </p>
        </div>
        <div className="p-4 sm:p-6">
          <div className="overflow-x-auto">
            <table className="w-full table-fixed">
              {/* Largeurs fixes : le tableau tient dans la page (texte long tronqué). */}
              <colgroup>
                <col style={{ width: "10%" }} />
                <col style={{ width: "9%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "4%" }} />
                <col style={{ width: "10%" }} />
                <col style={{ width: "10%" }} />
                <col style={{ width: "11%" }} />
                <col style={{ width: "8%" }} />
                <col style={{ width: "12%" }} />
                <col style={{ width: "7%" }} />
                <col style={{ width: "7%" }} />
              </colgroup>
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2 px-2 text-xs text-muted-foreground">
                    Référence
                  </th>
                  <th className="text-left py-2 px-2 text-xs text-muted-foreground">
                    Date
                  </th>
                  <th className="text-left py-2 px-2 text-xs text-muted-foreground">
                    Matériel
                  </th>
                  <th className="text-left py-2 px-2 text-xs text-muted-foreground">
                    Qté
                  </th>
                  <th className="text-left py-2 px-2 text-xs text-muted-foreground">
                    Direction
                  </th>
                  <th className="text-left py-2 px-2 text-xs text-muted-foreground">
                    Service
                  </th>
                  <th className="text-left py-2 px-2 text-xs text-muted-foreground">
                    Détenteur
                  </th>
                  <th className="text-left py-2 px-2 text-xs text-muted-foreground">
                    Priorité
                  </th>
                  <th className="text-left py-2 px-2 text-xs text-muted-foreground">
                    Statut
                  </th>
                  <th className="text-left py-2 px-2 text-xs text-muted-foreground">
                    Sortie
                  </th>
                  <th className="text-left py-2 px-2 text-xs text-muted-foreground">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.length === 0 ? (
                  <tr>
                    <td
                      colSpan={11}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      <div className="flex flex-col items-center gap-3">
                        <Clipboard className="h-10 w-10 opacity-50" />
                        <div>
                          <div className="text-card-foreground font-medium">
                            {demandes.length === 0
                              ? "Aucune demande pour le moment"
                              : "Aucune demande ne correspond aux critères"}
                          </div>
                          <div className="text-xs mt-1">
                            {demandes.length === 0
                              ? "Créez votre première demande de matériel."
                              : "Modifiez votre recherche ou vos filtres."}
                          </div>
                        </div>
                        {demandes.length === 0 && (
                          <button
                            onClick={openForm}
                            className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm"
                          >
                            <Plus className="h-4 w-4" />
                            Nouvelle demande
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ) : (
                  filtered.map((demande) => {
                    const sortie = getSortieOfDemande(demande);
                    return (
                      <tr
                        key={demande.id}
                        className="border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors"
                      >
                        <td className="py-2 px-2 text-xs font-mono text-card-foreground truncate">
                          {demande.reference}
                        </td>
                        <td className="py-2 px-2 text-sm text-card-foreground whitespace-nowrap">
                          {formatDateCourt(demande.date)}
                        </td>
                        <td className="py-2 px-2 text-sm text-card-foreground truncate">
                          {materielsDemande(demande)}
                        </td>
                        <td className="py-2 px-2 text-sm text-card-foreground">
                          {quantiteDemande(demande)}
                        </td>
                        <td className="py-2 px-2 text-sm text-card-foreground truncate">
                          {demande.direction}
                        </td>
                        <td className="py-2 px-2 text-sm text-card-foreground truncate">
                          {demande.service}
                        </td>
                        <td className="py-2 px-2 text-sm text-card-foreground truncate">
                          {demande.detenteurNom || "—"}
                        </td>
                        <td className="py-2 px-2">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${prioriteDemandeBadge(
                              demande.priorite
                            )}`}
                          >
                            {demande.priorite}
                          </span>
                        </td>
                        <td className="py-2 px-2">
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${statutDemandeBadge(
                              demande.statut
                            )}`}
                          >
                            {demande.statut}
                          </span>
                        </td>
                        <td className="py-2 px-2 text-sm truncate">
                          {sortie ? (
                            <span className="inline-flex min-w-0 max-w-full items-center gap-1 truncate font-mono text-card-foreground">
                              <Package className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                              {sortie.reference !== "—"
                                ? sortie.reference
                                : sortie.id}
                            </span>
                          ) : (
                            <span className="text-muted-foreground">—</span>
                          )}
                        </td>
                        <td className="py-2 px-2">
                          <div className="flex items-center gap-1">
                            <button
                              title="Voir le suivi"
                              onClick={() => setDetailDemande(demande)}
                              className="p-1.5 rounded text-primary hover:bg-primary/10 transition-colors"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                            <button
                              title="Voir l'historique"
                              onClick={() => setDetailDemande(demande)}
                              className="p-1.5 rounded text-primary hover:bg-primary/10 transition-colors"
                            >
                              <History className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* --------------------------------------------------------------
          Formulaire « Nouvelle demande »
      -------------------------------------------------------------- */}
      {showForm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="cm-modal border bg-popover w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-border sticky top-0 bg-card z-10">
              <div>
                <h3 className="text-lg text-card-foreground flex items-center gap-2">
                  <Send className="h-5 w-5 text-primary" />
                  {formStep === "form"
                    ? "Nouvelle demande"
                    : "Résumé de la demande"}
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  {formStep === "form"
                    ? "Renseignez les matériels demandés"
                    : "Vérifiez le récapitulatif avant envoi"}
                </p>
              </div>
              <button
                onClick={() => setShowForm(false)}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {formError && (
                <Message variant="danger" size="sm" icon={X}>
                  {formError}
                </Message>
              )}
              {formWarning && (
                <Message variant="warning" size="sm" icon={X}>
                  {formWarning}
                </Message>
              )}

              {/* Informations du demandeur (profil connecté) */}
              <div>
                <h4 className="text-sm text-card-foreground mb-3">
                  Informations du demandeur
                </h4>
                <div className="grid gap-3 sm:grid-cols-3">
                  {[
                    { label: "Nom", value: nom },
                    { label: "Prénom", value: prenom },
                    { label: "Direction", value: orgaProfil.direction },
                    { label: "Service", value: orgaProfil.service },
                    { label: "Fonction", value: "Fonction non renseignée" },
                    { label: "N° porte", value: user?.numeroPorte || "—" },
                  ].map((field) => (
                    <div
                      key={field.label}
                      className="p-3 border border-border rounded-lg bg-muted/20"
                    >
                      <div className="text-xs text-muted-foreground">
                        {field.label}
                      </div>
                      <div className="text-sm text-card-foreground">
                        {field.value}
                      </div>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground mt-2">
                  Récupérées automatiquement depuis votre profil connecté.
                </p>

                {formStep === "form" && (
                  <div className="mt-4 pt-4 border-t border-border">
                    <h5 className="text-xs text-card-foreground mb-3">
                      Détenteur du matériel
                    </h5>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      {[
                        {
                          key: "nom" as const,
                          label: "Nom du détenteur",
                          placeholder: "Ex. RAKOTO Jean",
                          maxLength: 150,
                        },
                        {
                          key: "fonction" as const,
                          label: "Fonction",
                          placeholder: "Ex. Responsable de service",
                          maxLength: 150,
                        },
                        {
                          key: "im" as const,
                          label: "IM",
                          placeholder: "Ex. MIN.001",
                          maxLength: 50,
                        },
                        {
                          key: "port" as const,
                          label: "Port",
                          placeholder: "Ex. +261 34 12 345 67",
                          maxLength: 50,
                        },
                      ].map((champ) => (
                        <div key={champ.key}>
                          <label
                            htmlFor={`detenteur-${champ.key}`}
                            className="block text-xs text-muted-foreground mb-1"
                          >
                            {champ.label}
                          </label>
                          <input
                            id={`detenteur-${champ.key}`}
                            value={detenteur[champ.key]}
                            maxLength={champ.maxLength}
                            onChange={(e) =>
                              mettreAJourDetenteur(champ.key, e.target.value)
                            }
                            placeholder={champ.placeholder}
                            className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm focus:ring-2 focus:ring-ring"
                          />
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground mt-2">
                      Facultatif : personne qui recevra le matériel.
                    </p>
                  </div>
                )}
              </div>

              {formStep === "form" ? (
                <>
                  {/* Matériel demandé */}
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <h4 className="text-sm text-card-foreground">
                        Matériel demandé
                      </h4>
                      <button
                        onClick={addLigne}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs border border-border rounded-lg hover:bg-muted transition-colors"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Ajouter un matériel
                      </button>
                    </div>

                    <div className="overflow-x-auto border border-border rounded-lg">
                      <table className="w-full">
                        <thead>
                          <tr className="border-b border-border bg-muted/20">
                            <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                              Matériel
                            </th>
                            <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                              Qté
                            </th>
                            <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                              Détenteur
                            </th>
                            <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                              Motif
                            </th>
                            <th className="w-10" />
                          </tr>
                        </thead>
                        <tbody>
                          {lignes.map((ligne, index) => (
                            <tr
                              key={index}
                              className="border-b border-border last:border-b-0"
                            >
                              <td className="py-2 px-2">
                                <select
                                  aria-label={`Matériel de la ligne ${index + 1}`}
                                  value={ligne.materielDocumentId || ""}
                                  onChange={(e) =>
                                    choisirMateriel(index, e.target.value)
                                  }
                                  className="w-full min-w-40 px-2 py-1.5 border border-border rounded bg-background text-sm"
                                >
                                  <option value="">
                                    {stockEnCours
                                      ? "Chargement du stock..."
                                      : "Choisir un matériel du stock..."}
                                  </option>
                                  {stockDisponible.map((m) => (
                                    <option key={m.documentId} value={m.documentId}>
                                      {m.designation}
                                      {m.categorie ? ` (${m.categorie})` : ""} —
                                      stock {m.quantiteStock ?? 0}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  type="number"
                                  min={1}
                                  max={stockDeLaLigne(ligne)}
                                  aria-label={`Quantité de la ligne ${index + 1}`}
                                  value={ligne.quantite}
                                  onChange={(e) =>
                                    updateLigne(index, {
                                      quantite: Number(e.target.value),
                                    })
                                  }
                                  className="w-20 px-2 py-1.5 border border-border rounded bg-background text-sm"
                                />
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  aria-label={`Détenteur de la ligne ${index + 1}`}
                                  value={ligne.detenteur || ""}
                                  onChange={(e) =>
                                    updateLigne(index, {
                                      detenteur: e.target.value,
                                    })
                                  }
                                  placeholder="Nom + fonction (ex: Rakoto, Chef IT)"
                                  className="w-full min-w-40 px-2 py-1.5 border border-border rounded bg-background text-sm"
                                />
                              </td>
                              <td className="py-2 px-2">
                                <input
                                  aria-label={`Motif de la ligne ${index + 1}`}
                                  value={ligne.motif}
                                  onChange={(e) =>
                                    updateLigne(index, {
                                      motif: e.target.value,
                                    })
                                  }
                                  placeholder="Ex. Nouveau, Service..."
                                  className="w-full min-w-32 px-2 py-1.5 border border-border rounded bg-background text-sm"
                                />
                              </td>
                              <td className="py-2 px-2 text-center">
                                <button
                                  onClick={() => removeLigne(index)}
                                  disabled={lignes.length === 1}
                                  title="Retirer la ligne"
                                  className="p-1.5 rounded text-muted-foreground hover:text-destructive hover:bg-destructive/10 disabled:opacity-30 transition-colors"
                                >
                                  <X className="h-4 w-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {stockIndisponible && (
                      <Message variant="danger" size="sm" icon={X}>
                        Stock illisible : la liste des matériels n'a pas pu être
                        chargée depuis le serveur. Vérifiez votre connexion
                        (ou reconnectez-vous) avant de saisir une demande.
                      </Message>
                    )}
                    {stockErreur && (
                      <Message variant="danger" size="sm" icon={X}>
                        {stockErreur}
                      </Message>
                    )}
                    {!stockEnCours &&
                      !stockIndisponible &&
                      !stockErreur &&
                      stockDisponible.length === 0 && (
                        <Message variant="warning" size="sm" icon={X}>
                          Aucun matériel disponible en stock : impossible de saisir
                          une demande pour le moment.
                        </Message>
                      )}
                  </div>

                  {/* Priorité + observation */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label className="block text-sm text-muted-foreground mb-1">
                        Priorité
                      </label>
                      <select
                        value={priorite}
                        onChange={(e) =>
                          setPriorite(e.target.value as PrioriteDemande)
                        }
                        className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm focus:ring-2 focus:ring-ring"
                      >
                        {PRIORITES_DEMANDE.map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm text-muted-foreground mb-1">
                        Observation
                      </label>
                      <textarea
                        rows={3}
                        value={observation}
                        onChange={(e) => setObservation(e.target.value)}
                        placeholder="Remarques complémentaires..."
                        className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm resize-none focus:ring-2 focus:ring-ring"
                      />
                    </div>
                  </div>
                </>
              ) : (
                /* ---------------- Résumé avant validation ---------------- */
                <div className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-3">
                    {[
                      { label: "Demandeur", value: `${nom} ${prenom}` },
                      {
                        label: "Direction / Service",
                        value: `${orgaProfil.direction} / ${orgaProfil.service}`,
                      },
                      { label: "Fonction", value: "Fonction non renseignée" },
                      ...(detenteur.nom.trim()
                        ? [
                            {
                              label: "Détenteur",
                              value:
                                detenteur.nom.trim() +
                                (detenteur.fonction.trim()
                                  ? ` — ${detenteur.fonction.trim()}`
                                  : ""),
                            },
                          ]
                        : []),
                      ...(detenteur.im.trim()
                        ? [{ label: "IM", value: detenteur.im.trim() }]
                        : []),
                      ...(detenteur.port.trim()
                        ? [{ label: "Port", value: detenteur.port.trim() }]
                        : []),
                      { label: "Priorité", value: priorite },
                      {
                        label: "Nombre de matériels",
                        value: String(
                          lignes.filter((l) => l.materiel.trim()).length
                        ),
                      },
                      {
                        label: "Quantité totale",
                        value: String(
                          lignes.reduce(
                            (sum, l) => sum + (Number(l.quantite) || 0),
                            0
                          )
                        ),
                      },
                    ].map((field) => (
                      <div
                        key={field.label}
                        className="p-3 border border-border rounded-lg bg-muted/20"
                      >
                        <div className="text-xs text-muted-foreground">
                          {field.label}
                        </div>
                        <div className="text-sm text-card-foreground">
                          {field.value}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="overflow-x-auto border border-border rounded-lg">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border bg-muted/20">
                          <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                            Matériel
                          </th>
                          <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                            Qté
                          </th>
                          <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                            Détenteur
                          </th>
                          <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                            Motif
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {lignes
                          .filter((l) => l.materielDocumentId)
                          .map((ligne, index) => (
                            <tr
                              key={index}
                              className="border-b border-border last:border-b-0"
                            >
                              <td className="py-2 px-3 text-sm text-card-foreground">
                                {ligne.materiel}
                              </td>
                              <td className="py-2 px-3 text-sm text-card-foreground">
                                {ligne.quantite}
                              </td>
                              <td className="py-2 px-3 text-sm text-card-foreground">
                                {ligne.detenteur || "—"}
                              </td>
                              <td className="py-2 px-3 text-sm text-card-foreground">
                                {ligne.motif || "—"}
                              </td>
                            </tr>
                          ))}
                      </tbody>
                    </table>
                  </div>

                  {observation.trim() && (
                    <div className="p-3 border border-border rounded-lg bg-muted/20">
                      <div className="text-xs text-muted-foreground mb-1">
                        Observation
                      </div>
                      <div className="text-sm text-card-foreground">
                        {observation}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row gap-3 p-6 border-t border-border sticky bottom-0 bg-card">
              <button
                onClick={() => setShowForm(false)}
                className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors"
              >
                Annuler
              </button>
              {formStep === "resume" && (
                <button
                  onClick={() => setFormStep("form")}
                  className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors"
                >
                  Retour
                </button>
              )}
              <div className="flex-1" />
              {formStep === "form" ? (
                <>
                  <button
                    onClick={() => submitDemande("Brouillon")}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors"
                  >
                    <Save className="h-4 w-4" />
                    Enregistrer comme brouillon
                  </button>
                  <button
                    onClick={goToResume}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                  >
                    Voir le résumé
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </>
              ) : (
                <button
                  onClick={() => submitDemande("En attente")}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                >
                  <Send className="h-4 w-4" />
                  Envoyer la demande
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* --------------------------------------------------------------
          Détail : timeline de suivi + sortie associée
      -------------------------------------------------------------- */}
      {detailDemande &&
        (() => {
          const timeline = getTimelineDemande(detailDemande);
          const sortie = getSortieOfDemande(detailDemande);
          return (
            <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
              <div className="cm-modal border bg-popover w-full max-w-3xl max-h-[90vh] overflow-y-auto">
                {/* Header */}
                <div className="flex items-start justify-between p-6 border-b border-border">
                  <div>
                    <h3 className="text-lg text-card-foreground flex items-center gap-2">
                      <Clipboard className="h-5 w-5 text-primary" />
                      Demande <span className="font-mono">{detailDemande.reference}</span>
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${statutDemandeBadge(
                          detailDemande.statut
                        )}`}
                      >
                        {detailDemande.statut}
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${prioriteDemandeBadge(
                          detailDemande.priorite
                        )}`}
                      >
                        {detailDemande.priorite}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {materielsDemande(detailDemande)}
                      </span>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-end gap-2">
                    <button
                      onClick={() => void exporterDemande("pdf")}
                      disabled={exportDemandeEnCours !== null}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-border rounded-lg hover:bg-muted transition-colors disabled:opacity-50"
                      title="Télécharger la demande en PDF"
                    >
                      <FileDown className="h-3.5 w-3.5" />
                      {exportDemandeEnCours === "pdf" ? "PDF…" : "PDF"}
                    </button>
                    <button
                      onClick={() => void exporterDemande("apercu")}
                      disabled={exportDemandeEnCours !== null}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-border rounded-lg hover:bg-muted transition-colors disabled:opacity-50"
                      title="Afficher la demande en PDF dans un nouvel onglet"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      Voir PDF
                    </button>
                    <button
                      onClick={() => void exporterDemande("excel")}
                      disabled={exportDemandeEnCours !== null}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs border border-border rounded-lg hover:bg-muted transition-colors disabled:opacity-50"
                      title="Télécharger la demande en classeur Excel (.xlsx)"
                    >
                      <FileSpreadsheet className="h-3.5 w-3.5" />
                      {exportDemandeEnCours === "excel" ? "Excel…" : "Excel"}
                    </button>
                    <button
                      onClick={() => setDetailDemande(null)}
                      className="text-muted-foreground hover:text-foreground transition-colors ml-1"
                      aria-label="Fermer"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                </div>

                <div className="p-6 space-y-6">
                  {/* Timeline de suivi */}
                  <div>
                    <h4 className="text-sm text-card-foreground mb-4 flex items-center gap-2">
                      <Clock className="h-4 w-4" />
                      Suivi de la demande
                    </h4>
                    <ol className="space-y-0">
                      {timeline.map((step, index) => (
                        <li key={step.label} className="flex gap-3">
                          <div className="flex flex-col items-center">
                            <span
                              className={`flex h-7 w-7 items-center justify-center rounded-full border-2 ${
                                step.ok
                                  ? "border-green-500 bg-green-100 text-green-600 dark:bg-green-900/40 dark:text-green-400"
                                  : "border-border bg-muted text-muted-foreground"
                              }`}
                            >
                              {step.ok ? (
                                <Check className="h-3.5 w-3.5" />
                              ) : (
                                <span className="h-2 w-2 rounded-full bg-current" />
                              )}
                            </span>
                            {index < timeline.length - 1 && (
                              <span
                                className={`w-0.5 h-6 ${
                                  step.ok ? "bg-green-500/60" : "bg-border"
                                }`}
                              />
                            )}
                          </div>
                          <div className="pb-4">
                            <div className="text-sm text-card-foreground">
                              {step.label}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {step.date
                                ? `${formatDateCourt(step.date)}${
                                    step.date.includes("T")
                                      ? ` — ${new Date(
                                          step.date
                                        ).toLocaleTimeString("fr-FR", {
                                          hour: "2-digit",
                                          minute: "2-digit",
                                        })}`
                                      : ""
                                  }`
                                : "—"}
                              {step.acteur ? ` — ${step.acteur}` : ""}
                            </div>
                            <div
                              className={`text-xs mt-0.5 ${
                                step.ok
                                  ? "text-green-600 dark:text-green-400"
                                  : "text-muted-foreground"
                              }`}
                            >
                              {step.statut}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ol>
                  </div>

                  {/* Informations */}
                  <div className="grid gap-4 sm:grid-cols-3">
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">
                        Référence
                      </div>
                      <div className="text-sm font-mono text-card-foreground">
                        {detailDemande.reference}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">
                        Date de demande
                      </div>
                      <div className="text-sm text-card-foreground">
                        {formatDateCourt(detailDemande.date)}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">
                        Demandeur
                      </div>
                      <div className="text-sm text-card-foreground">
                        {detailDemande.demandeur}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">
                        Direction
                      </div>
                      <div className="text-sm text-card-foreground">
                        {detailDemande.direction}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">
                        Service
                      </div>
                      <div className="text-sm text-card-foreground">
                        {detailDemande.service}
                      </div>
                    </div>
                    <div>
                      <div className="text-xs text-muted-foreground mb-1">
                        Validée par
                      </div>
                      <div className="text-sm text-card-foreground">
                        {detailDemande.validePar || "—"}
                      </div>
                    </div>
                  </div>

                  {/* Lignes demandées */}
                  <div className="overflow-x-auto border border-border rounded-lg">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-border bg-muted/20">
                          <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                            Matériel
                          </th>
                          <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                            Qté
                          </th>
                          <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                            Détenteur
                          </th>
                          <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                            Motif
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {detailDemande.lignes.map((ligne, index) => (
                          <tr
                            key={index}
                            className="border-b border-border last:border-b-0"
                          >
                            <td className="py-2 px-3 text-sm text-card-foreground">
                              {ligne.materiel}
                            </td>
                            <td className="py-2 px-3 text-sm text-card-foreground">
                              {ligne.quantite}
                              {/* Étape 2 : le Dépositaire peut ajuster la
                                  quantité ; la quantité demandée reste
                                  visible pour que le demandeur comprenne
                                  l'écart. */}
                              {typeof ligne.quantiteDemandee === "number" &&
                              ligne.quantiteDemandee !== ligne.quantite ? (
                                <span className="block text-xs text-muted-foreground">
                                  demandée : {ligne.quantiteDemandee}
                                </span>
                              ) : null}
                            </td>
                            <td className="py-2 px-3 text-sm text-card-foreground">
                              {ligne.detenteur || "—"}
                            </td>
                            <td className="py-2 px-3 text-sm text-card-foreground">
                              {ligne.motif || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Étape 2 « Décision » : le motif de rejet est
                      communiqué au demandeur (sinon le refus est opaque). */}
                  {detailDemande.motifRejet && (
                    <div className="p-4 border border-destructive/50 rounded-lg bg-destructive/5">
                      <h4 className="text-sm text-card-foreground mb-1 flex items-center gap-2">
                        <XCircle className="h-4 w-4 text-destructive" />
                        Motif du rejet
                      </h4>
                      <p className="text-sm text-muted-foreground">
                        {detailDemande.motifRejet}
                      </p>
                    </div>
                  )}

                  {detailDemande.observation && (
                    <div className="p-4 border border-border rounded-lg bg-muted/20">
                      <h4 className="text-sm text-card-foreground mb-1">
                        Observation
                      </h4>
                      <p className="text-sm text-muted-foreground">
                        {detailDemande.observation}
                      </p>
                    </div>
                  )}

                  {/* Sortie associée (lien demande -> sortie) */}
                  <div className="p-4 border border-border rounded-lg bg-muted/20">
                    <h4 className="text-sm text-card-foreground mb-3 flex items-center gap-2">
                      <Package className="h-4 w-4" />
                      Sortie associée
                    </h4>
                    {sortie ? (
                      <div className="grid gap-4 sm:grid-cols-3">
                        <div>
                          <div className="text-xs text-muted-foreground mb-1">
                            Référence
                          </div>
                          <div className="text-sm font-mono text-card-foreground">
                            {sortie.reference !== "—"
                              ? sortie.reference
                              : sortie.id}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-muted-foreground mb-1">
                            Statut
                          </div>
                          <div
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${
                              sortie.statut === "Sortie effectuée"
                                ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                                : "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400"
                            }`}
                          >
                            {sortie.statut}
                          </div>
                        </div>
                        <div>
                          <div className="text-xs text-muted-foreground mb-1">
                            Bénéficiaire
                          </div>
                          <div className="text-sm text-card-foreground">
                            {sortie.beneficiaire}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        Aucune sortie enregistrée pour le moment.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })()}
    </div>
  );
}
