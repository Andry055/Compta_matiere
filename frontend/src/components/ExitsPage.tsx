import { Fragment, useEffect, useMemo, useState } from "react";
import {
  ArrowUpFromLine,
  Search,
  SlidersHorizontal,
  Eye,
  History,
  FileText,
  Download,
  ChevronLeft,
  ChevronRight,
  Package,
  Clock,
  BadgeCheck,
  CheckCircle2,
  RotateCcw,
  ClipboardList,
} from "lucide-react";
import { User } from "../App";
import {
  sortieRecords,
  SortieRecord,
  STATUTS_SORTIE,
  getStatistiquesSorties,
} from "../lib/movements";
import { fetchDirections, fetchSorties, fetchTransferts } from "../lib/api";
import { getAllDemandes } from "../lib/demandes";
import { TransfertRecord } from "../lib/transferts";
import { LigneSortie, sortiesDeDirection } from "../lib/sortiesDirection";
import {
  MovementDetailModal,
  MouvementDetailTab,
} from "./MovementDetailModal";
import { TransfertDetailModal } from "./TransfertDetailModal";
import { Message } from "./ui/message";

const PAGE_SIZE = 5;

function getStatusColor(statut: string) {
  switch (statut) {
    case "Validée":
    case "Sortie effectuée":
      return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
    case "Demandée":
    case "En préparation":
      return "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400";
    case "Annulée":
      return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400";
    default:
      return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400";
  }
}

interface ExitsPageProps {
  user?: User;
  /** Ouvre la demande associée dans le module Demandes */
  onViewRequest?: (requestId: number) => void;
}

export function ExitsPage({ user, onViewRequest }: ExitsPageProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [searchOpen, setSearchOpen] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("Tous");
  const [directionFilter, setDirectionFilter] = useState("Toutes");
  const [serviceFilter, setServiceFilter] = useState("Tous");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<SortieRecord | null>(null);
  const [detailTab, setDetailTab] = useState<MouvementDetailTab>("details");
  const [modalOpen, setModalOpen] = useState(false);
  const [regroupement, setRegroupement] = useState<
    "aucun" | "direction" | "demandeur"
  >("direction");
  // Transferts de la direction, présentés dans le tableau des sorties.
  const [transferts, setTransferts] = useState<TransfertRecord[]>([]);
  const [directionsRef, setDirectionsRef] = useState<
    { nom?: string; abbreviation?: string }[]
  >([]);
  const [selectedTransfert, setSelectedTransfert] =
    useState<TransfertRecord | null>(null);
  const [transfertOpen, setTransfertOpen] = useState(false);

  // Données : API Strapi si elle répond, sinon repli sur les données locales
  const [records, setRecords] = useState<SortieRecord[]>(sortieRecords);
  const [dataOrigin, setDataOrigin] = useState<"chargement" | "api" | "local">(
    "chargement"
  );

  useEffect(() => {
    let cancelled = false;
    fetchSorties().then((data) => {
      if (cancelled) return;
      if (data && data.length > 0) {
        setRecords(data);
        setDataOrigin("api");
      } else if (user?.role === "demandeur") {
        // Demandeur : donn�es r�elles du backend uniquement (pas de repli
        // sur les donn�es de d�monstration), pour rester coh�rent avec sa
        // direction.
        setRecords([]);
        setDataOrigin("api");
      } else {
        setRecords(sortieRecords);
        setDataOrigin("local");
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Transferts de la direction : lus uniquement pour le Demandeur, qui doit
  // retrouver dans ses sorties les transferts partis de sa direction.
  useEffect(() => {
    if (user?.role !== "demandeur") return;
    let cancelled = false;
    void Promise.all([
      fetchTransferts().catch(() => [] as TransfertRecord[]),
      fetchDirections().catch(() => []),
    ]).then(([liste, directions]) => {
      if (cancelled) return;
      setTransferts(liste || []);
      setDirectionsRef(directions || []);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.role]);

  const isDemandeur = user?.role === "demandeur";
  const isAdminView = user?.role === "admin";
  const canExport = !!user && (user.permissions?.includes("all") || user.role !== "demandeur");

  // Périmètre : le Demandeur ne voit que les sorties de son service / direction,
  // PLUS les transferts partant de sa direction (jamais ceux des autres).
  const scopedRecords = useMemo(
    () => sortiesDeDirection(records, transferts, user, directionsRef),
    [records, transferts, user, directionsRef]
  );

  // Libellé de la demande associée : référence lue dans la base via l'API,
  // puis repli local pour les données de démonstration.
  const demandeLabel = (sortie: SortieRecord) => {
    if (sortie.demandeReference) return sortie.demandeReference;
    if (!sortie.demandeId) return null;
    const dem = getAllDemandes().find((d) => d.id === sortie.demandeId);
    return dem ? dem.reference : `Demande n° ${sortie.demandeId}`;
  };

  const directions = useMemo(
    () => ["Toutes", ...Array.from(new Set(scopedRecords.map((s) => s.direction)))],
    [scopedRecords]
  );
  const services = useMemo(
    () => ["Tous", ...Array.from(new Set(scopedRecords.map((s) => s.serviceDemandeur)))],
    [scopedRecords]
  );

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return scopedRecords.filter((sortie) => {
      const matchesSearch =
        !term ||
        sortie.reference.toLowerCase().includes(term) ||
        sortie.materiel.toLowerCase().includes(term) ||
        sortie.beneficiaire.toLowerCase().includes(term) ||
        sortie.responsable.toLowerCase().includes(term) ||
        sortie.serviceDemandeur.toLowerCase().includes(term);
      const matchesStatus = statusFilter === "Tous" || sortie.statut === statusFilter;
      const matchesDirection = directionFilter === "Toutes" || sortie.direction === directionFilter;
      const matchesService =
        serviceFilter === "Tous" || sortie.serviceDemandeur === serviceFilter;
      const matchesDebut = !dateDebut || sortie.dateSortie >= dateDebut;
      const matchesFin = !dateFin || sortie.dateSortie <= dateFin;
      return (
        matchesSearch &&
        matchesStatus &&
        matchesDirection &&
        matchesService &&
        matchesDebut &&
        matchesFin
      );
    });
  }, [
    scopedRecords,
    searchTerm,
    statusFilter,
    directionFilter,
    serviceFilter,
    dateDebut,
    dateFin,
  ]);

  const stats = getStatistiquesSorties(scopedRecords);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const visibleRows = filtered.slice(startIndex, startIndex + PAGE_SIZE);

  const groupesSorties = useMemo(() => {
    if (!isAdminView || regroupement === "aucun") return null;
    const map = new Map<string, LigneSortie[]>();
    for (const sortie of visibleRows) {
      let cle = "—";
      if (regroupement === "direction") {
        cle =
          sortie.direction && sortie.direction !== "—"
            ? sortie.direction
            : "Sans direction";
      } else {
        const demandeurNom =
          (sortie.demandeur && sortie.demandeur.trim()) ||
          (sortie.beneficiaire && sortie.beneficiaire !== "—"
            ? sortie.beneficiaire
            : "");
        cle = demandeurNom || "Sans demandeur";
      }
      if (!map.has(cle)) map.set(cle, []);
      map.get(cle)!.push(sortie);
    }
    return Array.from(map.entries())
      .sort(([a], [b]) => a.localeCompare(b, "fr"))
      .map(([titre, sorties]) => ({ titre, sorties }));
  }, [isAdminView, regroupement, visibleRows]);

  const resetFilters = () => {
    setSearchTerm("");
    setStatusFilter("Tous");
    setDirectionFilter("Toutes");
    setServiceFilter("Tous");
    setDateDebut("");
    setDateFin("");
    setPage(1);
  };

  const openDetail = (ligne: LigneSortie, tab: MouvementDetailTab) => {
    // Ligne issue d'un transfert : son d�tail (signatures, PDF) est propre au
    // transfert, pas � un ordre de sortie.
    if (ligne.transfert) {
      setSelectedTransfert(ligne.transfert);
      setTransfertOpen(true);
      return;
    }
    setSelected(ligne);
    setDetailTab(tab);
    setModalOpen(true);
  };

  const exportFiltered = () => {
    if (!canExport) return;
    const headers = [
      "ReferenceSortie",
      "DateSortie",
      "Materiel",
      "Quantite",
      "ServiceDemandeur",
      "Direction",
      "DemandeAssociee",
      "Beneficiaire",
      "Responsable",
      "Statut",
    ];
    const lines = filtered.map((s) =>
      [
        s.reference,
        s.dateSortie,
        `"${s.materiel}"`,
        s.quantite,
        `"${s.serviceDemandeur}"`,
        s.direction,
        s.demandeReference || (s.demandeId ? `Demande ${s.demandeId}` : ""),
        `"${s.beneficiaire}"`,
        `"${s.responsable}"`,
        s.statut,
      ].join(",")
    );
    const csv =
      "data:text/csv;charset=utf-8," +
      encodeURIComponent([headers.join(","), ...lines].join("\n"));
    const link = document.createElement("a");
    link.setAttribute("href", csv);
    link.setAttribute("download", `sorties_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const statCards = [
    {
      label: isDemandeur ? "Total des transferts" : "Total des sorties",
      value: stats.total,
      icon: Package,
      iconClass:
        "bg-blue-100 text-blue-600 rounded-lg dark:bg-blue-900/30 dark:text-blue-400",
    },
    {
      label: `${isDemandeur ? "Transferts" : "Sorties"} du mois (${stats.moisLabel})`,
      value: stats.duMois,
      icon: ArrowUpFromLine,
      iconClass:
        "bg-purple-100 text-purple-600 rounded-lg dark:bg-purple-900/30 dark:text-purple-400",
    },
    {
      label: isDemandeur ? "Transferts en attente" : "Sorties en attente",
      value: stats.enAttente,
      icon: Clock,
      iconClass:
        "bg-orange-100 text-orange-600 rounded-lg dark:bg-orange-900/30 dark:text-orange-400",
    },
    {
      label: isDemandeur ? "Transferts validés" : "Sorties validées",
      value: stats.validees,
      icon: CheckCircle2,
      iconClass:
        "bg-green-100 text-green-600 rounded-lg dark:bg-green-900/30 dark:text-green-400",
    },
  ];

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl tracking-tight mb-2 text-foreground">
            Sorties
          </h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            {isDemandeur
              ? "Transferts validés partant de votre direction"
              : "Suivi des sorties de matériels"}
          </p>
          <div className="mt-1 text-xs text-muted-foreground">
            {dataOrigin === "chargement" && "Connexion au serveur..."}
            {dataOrigin === "api" && "Source : API Strapi (backend en ligne)"}
            {dataOrigin === "local" &&
              "Source : données locales (backend hors ligne ou vide)"}
          </div>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => setSearchOpen((v) => !v)}
            className="inline-flex items-center gap-2 px-4 py-2 border border-border rounded-lg bg-background hover:bg-accent hover:text-accent-foreground transition-colors text-sm"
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
          {canExport && (
            <button
              onClick={exportFiltered}
              className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm"
            >
              <Download className="h-4 w-4" />
              Exporter
            </button>
          )}
        </div>
      </div>

      {isDemandeur && (
        <Message variant="info" size="sm" icon={BadgeCheck}>
          Périmètre : uniquement les transferts <strong>validés</strong> par les
          3 signataires (responsable du transfert, dépositaire, logistique)
          partant de {user?.department || "votre direction"}. Aucune sortie de
          stock ni transfert d'une autre direction n'est affiché.
        </Message>
      )}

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
              placeholder="Rechercher par référence, matériel, bénéficiaire, responsable, service..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              className="w-full pl-10 pr-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring focus:border-transparent text-sm"
            />
          </div>
        </div>
      )}

      {/* Filtres */}
      {filtersOpen && (
        <div className="cm-panel cm-panel-solid rounded-lg p-4 sm:p-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {isAdminView && (
              <div>
                <label className="block text-xs text-muted-foreground mb-1">
                  Regrouper par
                </label>
                <select
                  value={regroupement}
                  onChange={(e) => {
                    setRegroupement(
                      e.target.value as "aucun" | "direction" | "demandeur"
                    );
                    setPage(1);
                  }}
                  className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm focus:ring-2 focus:ring-ring"
                >
                  <option value="aucun">Aucun (liste)</option>
                  <option value="direction">Direction</option>
                  <option value="demandeur">Demandeur</option>
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs text-muted-foreground mb-1">
                Statut
              </label>
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm focus:ring-2 focus:ring-ring"
              >
                <option value="Tous">Tous les statuts</option>
                {STATUTS_SORTIE.map((statut) => (
                  <option key={statut} value={statut}>
                    {statut}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1">
                Direction
              </label>
              <select
                value={directionFilter}
                onChange={(e) => {
                  setDirectionFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm focus:ring-2 focus:ring-ring"
              >
                {directions.map((direction) => (
                  <option key={direction} value={direction}>
                    {direction}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1">
                Service
              </label>
              <select
                value={serviceFilter}
                onChange={(e) => {
                  setServiceFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm focus:ring-2 focus:ring-ring"
              >
                {services.map((service) => (
                  <option key={service} value={service}>
                    {service}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1">
                Date du
              </label>
              <input
                type="date"
                value={dateDebut}
                onChange={(e) => {
                  setDateDebut(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm"
              />
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1">
                Date au
              </label>
              <input
                type="date"
                value={dateFin}
                onChange={(e) => {
                  setDateFin(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm"
              />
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
        </div>
      )}

      {/* Tableau */}
      <div className="cm-panel cm-panel-solid rounded-lg">
        <div className="p-4 sm:p-6 border-b border-border">
          <h3 className="text-lg text-card-foreground">
            {isDemandeur
              ? `Tableau des transferts (${filtered.length})`
              : `Tableau des sorties (${filtered.length})`}
          </h3>
          <p className="text-sm text-muted-foreground mt-1">
            {isDemandeur
              ? "Transferts validés partant de votre direction"
              : "Demande → Validation → Préparation → Sortie → Bénéficiaire → Historique"}
          </p>
        </div>
        <div className="p-4 sm:p-6">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-3 text-sm text-muted-foreground">
                    {isDemandeur ? "Référence transfert" : "Référence de sortie"}
                  </th>
                  <th className="text-left py-3 px-3 text-sm text-muted-foreground">
                    {isDemandeur ? "Date du transfert" : "Date de sortie"}
                  </th>
                  <th className="text-left py-3 px-3 text-sm text-muted-foreground">Matériel</th>
                  <th className="text-left py-3 px-3 text-sm text-muted-foreground">Quantité</th>
                  <th className="text-left py-3 px-3 text-sm text-muted-foreground">
                    {isDemandeur ? "Service d'origine" : "Service demandeur"}
                  </th>
                  <th className="text-left py-3 px-3 text-sm text-muted-foreground">
                    {isDemandeur ? "Direction d'origine" : "Direction"}
                  </th>
                  {!isDemandeur && (
                    <th className="text-left py-3 px-3 text-sm text-muted-foreground">Demande associée</th>
                  )}
                  <th className="text-left py-3 px-3 text-sm text-muted-foreground">
                    {isDemandeur ? "Direction destinataire" : "Bénéficiaire"}
                  </th>
                  <th className="text-left py-3 px-3 text-sm text-muted-foreground">Responsable</th>
                  <th className="text-left py-3 px-3 text-sm text-muted-foreground">Statut</th>
                  <th className="text-left py-3 px-3 text-sm text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {(() => {
                  const colSpan = isDemandeur ? 10 : 11;
                  const lignesAffichees = visibleRows;
                  if (lignesAffichees.length === 0) {
                    return (
                      <tr>
                        <td
                          colSpan={colSpan}
                          className="py-10 text-center text-sm text-muted-foreground"
                        >
                          {isDemandeur && scopedRecords.length === 0
                            ? "Aucun transfert validé ne part de votre direction"
                            : isDemandeur
                              ? "Aucun transfert ne correspond aux critères."
                              : "Aucune sortie ne correspond aux critères."}
                        </td>
                      </tr>
                    );
                  }
                  const renderLigne = (sortie: LigneSortie) => (
<tr
                      key={sortie.id}
                      className="border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors"
                    >
                      <td className="py-3 px-3 text-sm font-mono text-card-foreground">
                        {sortie.reference}
                      </td>
                      <td className="py-3 px-3 text-sm text-card-foreground whitespace-nowrap">
                        {new Date(sortie.dateSortie).toLocaleDateString("fr-FR")}
                      </td>
                      <td className="py-3 px-3 text-sm text-card-foreground max-w-[200px] truncate">
                        {sortie.materiel}
                      </td>
                      <td className="py-3 px-3 text-sm text-card-foreground">
                        {sortie.quantite}
                      </td>
                      <td className="py-3 px-3 text-sm text-card-foreground max-w-[160px] truncate">
                        {sortie.serviceDemandeur}
                      </td>
                      <td className="py-3 px-3 text-sm text-card-foreground">
                        {sortie.direction}
                      </td>
                      {!isDemandeur && (
                      <td className="py-3 px-3 text-sm">
                        {sortie.demandeId && onViewRequest ? (
                          <button
                            onClick={() => onViewRequest(sortie.demandeId!)}
                            className="inline-flex items-center gap-1 text-primary hover:bg-primary/10 px-2 py-1 rounded transition-colors"
                            title="Voir la demande associée"
                          >
                            <ClipboardList className="h-3.5 w-3.5" />
                            {demandeLabel(sortie)}
                          </button>
                        ) : sortie.demandeId ? (
                          <span className="font-mono text-card-foreground">
                            {demandeLabel(sortie)}
                          </span>
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      )}
                      <td className="py-3 px-3 text-sm text-card-foreground">
                        {sortie.beneficiaire}
                      </td>
                      <td className="py-3 px-3 text-sm text-card-foreground">
                        {sortie.responsable}
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${getStatusColor(
                            sortie.statut
                          )}`}
                        >
                          {sortie.statut}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1">
                          <button
                            title="Voir détails"
                            onClick={() => openDetail(sortie, "details")}
                            className="p-1.5 rounded text-primary hover:bg-primary/10 transition-colors"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {!sortie.transfert && sortie.demandeId && onViewRequest && (
                            <button
                              title="Voir la demande associée"
                              onClick={() => onViewRequest(sortie.demandeId!)}
                              className="p-1.5 rounded text-primary hover:bg-primary/10 transition-colors"
                            >
                              <ClipboardList className="h-4 w-4" />
                            </button>
                          )}
                          {!sortie.transfert && (
                            <>
                              <button
                                title="Voir historique"
                                onClick={() => openDetail(sortie, "historique")}
                                className="p-1.5 rounded text-primary hover:bg-primary/10 transition-colors"
                              >
                                <History className="h-4 w-4" />
                              </button>
                              <button
                                title="Consulter le justificatif"
                                onClick={() => openDetail(sortie, "documents")}
                                className="p-1.5 rounded text-primary hover:bg-primary/10 transition-colors"
                              >
                                <FileText className="h-4 w-4" />
                              </button>
                            </>
                          )}
                          {canExport && (
                            <button
                              title="Exporter"
                              onClick={() => {
                                setSelected(sortie);
                                setDetailTab("details");
                                setModalOpen(true);
                              }}
                              className="p-1.5 rounded text-muted-foreground hover:bg-muted transition-colors"
                            >
                              <Download className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                  if (groupesSorties) {
                    return groupesSorties.map((groupe) => (
                      <Fragment key={groupe.titre}>
                        <tr className="bg-muted/40">
                          <td
                            colSpan={colSpan}
                            className="py-2.5 px-3 text-sm font-medium text-card-foreground"
                          >
                            {groupe.titre}
                            <span className="ml-2 text-xs font-normal text-muted-foreground">
                              ({groupe.sorties.length} ligne{groupe.sorties.length > 1 ? "s" : ""})
                            </span>
                          </td>
                        </tr>
                        {groupe.sorties.map(renderLigne)}
                      </Fragment>
                    ));
                  }
                  return visibleRows.map(renderLigne);
                })()}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {filtered.length > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4">
              <div className="text-xs text-muted-foreground">
                {filtered.length === 0
                  ? "0 résultat"
                  : `${startIndex + 1}-${Math.min(
                      startIndex + PAGE_SIZE,
                      filtered.length
                    )} sur ${filtered.length} sorties`}
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="inline-flex items-center gap-1 px-3 py-1.5 border border-border rounded-lg text-sm text-muted-foreground hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Précédent
                </button>
                <span className="text-xs text-muted-foreground">
                  Page {currentPage} / {totalPages}
                </span>
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="inline-flex items-center gap-1 px-3 py-1.5 border border-border rounded-lg text-sm text-muted-foreground hover:bg-muted disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Suivant
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal détail d'un transfert de la direction */}
      <TransfertDetailModal
        open={transfertOpen}
        transfert={selectedTransfert}
        user={user}
        onChanged={() => {
          void fetchTransferts().then((liste) => setTransferts(liste || []));
        }}
        onClose={() => setTransfertOpen(false)}
      />

      {/* Modal détail */}
      <MovementDetailModal
        open={modalOpen}
        type="sortie"
        sortie={selected}
        initialTab={detailTab}
        canExport={canExport}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
}
