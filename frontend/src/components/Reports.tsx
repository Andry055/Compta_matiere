import { useEffect, useMemo, useState } from "react"
import { BarChart3, Download, FileText, Calendar, Filter, Search, TrendingUp, Package, ArrowUpDown, Users, Clipboard, Eye, Printer, Inbox, ArrowDownToLine, X } from "lucide-react"
import { User } from "../App"
import {
  getDemandesForUser,
  STATUTS_DEMANDE,
  materielsDemande,
  quantiteDemande,
  formatDateCourt,
  splitDepartementDemandeur,
} from "../lib/demandes"
import {
  sortiesPerimetre,
  entreesPerimetre,
  getStatutEntreeAffiche,
  getReferenceDate,
  type EntreeRecord,
} from "../lib/movements"
import { useDashboardLive } from "../lib/useDashboardLive"
import {
  RedditionSection,
  type RedditionOnglet,
} from "./RedditionSection"
import {
  fetchRapportStatistiques,
  type RapportStatistiques,
} from "../lib/reddition"
import {
  genererExcelTableau,
  genererPdfTableau,
  type TableauExport,
} from "../lib/exportsTableau"

interface ReportData {
  id: string;
  name: string;
  type: "Mouvements" | "Équipements";
  description: string;
  count: (stats: RapportStatistiques) => number;
  tab: RedditionOnglet;
}

const availableReports: ReportData[] = [
  {
    id: "movements",
    name: "Rapport des Mouvements",
    type: "Mouvements",
    description: "Liste complète des entrées et sorties d'équipements",
    count: (stats) => stats.entrees + stats.sorties,
    tab: "etat-appreciatif",
  },
  {
    id: "equipment",
    name: "Inventaire des Équipements",
    type: "Équipements",
    description: "Registre complet de tous les équipements avec statut",
    count: (stats) => stats.materiels,
    tab: "inventaire",
  },
  {
    id: "recapitulation",
    name: "Récapitulation annuelle",
    type: "Mouvements",
    description: "Synthèse des entrées, sorties et soldes annuels",
    count: (stats) => stats.entrees + stats.sorties,
    tab: "recapitulation",
  },
];

export function Reports({ user }: { user?: User }) {
  const [searchTerm, setSearchTerm] = useState("")
  const [typeFilter, setTypeFilter] = useState("Tous")
  const [requestedTab, setRequestedTab] =
    useState<RedditionOnglet>("recapitulation")
  const [statistiques, setStatistiques] =
    useState<RapportStatistiques | null>(null)
  const [statistiquesErreur, setStatistiquesErreur] = useState<string | null>(
    null
  )
  const [statistiquesEnChargement, setStatistiquesEnChargement] =
    useState(true)

  useEffect(() => {
    if (user?.role === "demandeur") return
    let active = true
    setStatistiquesEnChargement(true)
    setStatistiquesErreur(null)
    void fetchRapportStatistiques()
      .then((data) => {
        if (!active) return
        if (!data) {
          setStatistiquesErreur(
            "Les statistiques n'ont pas pu être chargées depuis le backend."
          )
          return
        }
        setStatistiques(data)
      })
      .catch(() => {
        if (active) {
          setStatistiquesErreur(
            "Erreur de connexion au backend pendant le chargement des rapports."
          )
        }
      })
      .finally(() => {
        if (active) setStatistiquesEnChargement(false)
      })
    return () => {
      active = false
    }
  }, [user?.role])

  // Espace Demandeur : rapports autorisés par le rôle
  if (user?.role === "demandeur") {
    return <DemandeurReports user={user} />
  }

  const filteredReports = availableReports.filter(report => {
    const matchesSearch = report.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         report.description.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesType = typeFilter === "Tous" || report.type === typeFilter
    return matchesSearch && matchesType
  })

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "Mouvements":
        return ArrowUpDown;
      case "Équipements":
        return Package;
      default:
        return FileText;
    }
  }

  const getTypeColor = (type: string) => {
    switch (type) {
      case "Mouvements":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400";
      case "Équipements":
        return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400";
    }
  }

  const ouvrirRapport = (tab: RedditionOnglet) => {
    setRequestedTab(tab)
    document
      .getElementById("reddition-section")
      ?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl tracking-tight mb-2 text-foreground">
            Rapports et Exports
          </h1>
          <p className="text-muted-foreground">
            Génération et export des rapports système
          </p>
        </div>
        <button
          onClick={() => ouvrirRapport("recapitulation")}
          className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
        >
          <FileText className="h-4 w-4" />
          Ouvrir les rapports officiels
        </button>
      </div>

      {/* Reddition de compte (dépositaire, comptable, logistique) */}
      <RedditionSection
        user={user}
        requestedTab={requestedTab}
        onTabChange={setRequestedTab}
      />

      {statistiquesErreur && (
        <div
          role="alert"
          className="rounded-lg border border-destructive/40 bg-destructive/5 p-4 text-sm text-destructive"
        >
          {statistiquesErreur} Vérifiez la connexion au backend et vos droits
          d'accès aux rapports.
        </div>
      )}

      {/* Statistics Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="cm-panel cm-panel-solid rounded-lg p-4">
          <div className="flex items-center gap-3">
            <FileText className="h-8 w-8 p-2 bg-blue-100 text-blue-600 rounded-lg dark:bg-blue-900/30 dark:text-blue-400" />
            <div>
              <div className="text-sm text-muted-foreground">
                Matériels en base
              </div>
              <div className="text-xl text-card-foreground">
                {statistiquesEnChargement
                  ? "…"
                  : (statistiques?.materiels.toLocaleString("fr-FR") ?? "—")}
              </div>
            </div>
          </div>
        </div>

        <div className="cm-panel cm-panel-solid rounded-lg p-4">
          <div className="flex items-center gap-3">
            <Calendar className="h-8 w-8 p-2 bg-green-100 text-green-600 rounded-lg dark:bg-green-900/30 dark:text-green-400" />
            <div>
              <div className="text-sm text-muted-foreground">
                Entrées en base
              </div>
              <div className="text-xl text-card-foreground">
                {statistiquesEnChargement
                  ? "…"
                  : (statistiques?.entrees.toLocaleString("fr-FR") ?? "—")}
              </div>
            </div>
          </div>
        </div>

        <div className="cm-panel cm-panel-solid rounded-lg p-4">
          <div className="flex items-center gap-3">
            <TrendingUp className="h-8 w-8 p-2 bg-purple-100 text-purple-600 rounded-lg dark:bg-purple-900/30 dark:text-purple-400" />
            <div>
              <div className="text-sm text-muted-foreground">
                Sorties en base
              </div>
              <div className="text-xl text-card-foreground">
                {statistiquesEnChargement
                  ? "…"
                  : (statistiques?.sorties.toLocaleString("fr-FR") ?? "—")}
              </div>
            </div>
          </div>
        </div>

        <div className="cm-panel cm-panel-solid rounded-lg p-4">
          <div className="flex items-center gap-3">
            <Download className="h-8 w-8 p-2 bg-orange-100 text-orange-600 rounded-lg dark:bg-orange-900/30 dark:text-orange-400" />
            <div>
              <div className="text-sm text-muted-foreground">
                Directions en base
              </div>
              <div className="text-xl text-card-foreground">
                {statistiquesEnChargement
                  ? "…"
                  : (statistiques?.directions.toLocaleString("fr-FR") ?? "—")}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="cm-panel cm-panel-solid rounded-lg p-6">
        <h3 className="text-lg text-card-foreground mb-4">Actions Rapides</h3>
        <div className="grid gap-3 md:grid-cols-2">
          <button
            onClick={() => ouvrirRapport("etat-appreciatif")}
            className="flex items-center gap-3 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg hover:bg-blue-100 dark:hover:bg-blue-900/30 transition-colors"
          >
            <ArrowUpDown className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <div className="text-left">
              <div className="text-sm text-blue-900 dark:text-blue-100">
                Mouvements Aujourd'hui
              </div>
              <div className="text-xs text-blue-600 dark:text-blue-400">
                Consulter et exporter depuis la base
              </div>
            </div>
          </button>

          <button
            onClick={() => ouvrirRapport("inventaire")}
            className="flex items-center gap-3 p-4 bg-green-50 dark:bg-green-900/20 rounded-lg hover:bg-green-100 dark:hover:bg-green-900/30 transition-colors"
          >
            <Package className="h-5 w-5 text-green-600 dark:text-green-400" />
            <div className="text-left">
              <div className="text-sm text-green-900 dark:text-green-100">
                Inventaire Complet
              </div>
              <div className="text-xs text-green-600 dark:text-green-400">
                Consulter et exporter depuis la base
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="cm-panel cm-panel-solid rounded-lg p-6">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Rechercher un rapport..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring focus:border-transparent"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring"
            >
              <option value="Tous">Tous les types</option>
              <option value="Mouvements">Mouvements</option>
              <option value="Équipements">Équipements</option>
            </select>
          </div>
        </div>
      </div>

      {/* Reports List */}
      <div className="cm-panel cm-panel-solid rounded-lg">
        <div className="p-6 border-b border-border">
          <h3 className="text-lg text-card-foreground">
            Rapports Disponibles ({filteredReports.length})
          </h3>
        </div>
        <div className="p-6">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {filteredReports.map((report) => {
              const IconComponent = getTypeIcon(report.type);
              return (
                <div
                  key={report.id}
                  className="border border-border rounded-lg p-4 hover:bg-muted/30 transition-colors"
                >
                  <div className="flex items-start gap-3 mb-3">
                    <IconComponent className="h-5 w-5 mt-1 text-primary" />
                    <div className="flex-1 min-w-0">
                      <h4 className="text-sm text-card-foreground truncate">
                        {report.name}
                      </h4>
                      <p className="text-xs text-muted-foreground mt-1">
                        {report.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 mb-3">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs ${getTypeColor(
                        report.type
                      )}`}
                    >
                      {report.type}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {statistiquesEnChargement
                        ? "Chargement…"
                        : statistiquesErreur
                        ? "Données indisponibles"
                        : statistiques
                        ? `${report.count(statistiques).toLocaleString("fr-FR")} enregistrements en base`
                        : "Données indisponibles"}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => ouvrirRapport(report.tab)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-primary text-primary-foreground rounded hover:bg-primary/90 transition-colors"
                    >
                      Consulter et exporter
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Espace Demandeur : rapports auxquels le rôle donne accès
// ---------------------------------------------------------------------------

interface DemandeurReportDef {
  id: string;
  name: string;
  description: string;
  type: "Demandes" | "Sorties" | "Mouvements" | "Statistiques";
}

const DEMANDEUR_REPORTS: DemandeurReportDef[] = [
  {
    id: "mes-demandes",
    name: "Historique de mes demandes",
    description: "Toutes mes demandes de matériel avec statut et priorité",
    type: "Demandes",
  },
  {
    id: "mes-sorties",
    name: "Historique de mes sorties",
    description: "Sorties liées à mes demandes et à mon service",
    type: "Sorties",
  },
  {
    id: "materiels-recus",
    name: "Matériels reçus",
    description: "Matériel effectivement remis à mon service",
    type: "Sorties",
  },
  {
    id: "mouvements-service",
    name: "Mouvements de mon service",
    description: "Entrées accessibles et sorties de mon périmètre",
    type: "Mouvements",
  },
  {
    id: "statistiques",
    name: "Statistiques de mon service",
    description: "Synthèse des indicateurs de mon périmètre",
    type: "Statistiques",
  },
];

interface DemandeurReportRow {
  reference: string;
  type?: string;
  date: string;
  materiel: string;
  categorie: string;
  quantite: number;
  direction: string;
  service: string;
  beneficiaire?: string;
  priorite?: string;
  statut: string;
}

/** Lignes brutes d'un rapport (données réelles de l'application) */
function buildBaseRows(
  reportId: string | null,
  demandes: ReturnType<typeof getDemandesForUser>,
  sorties: ReturnType<typeof sortiesPerimetre>,
  entrees: EntreeRecord[] = []
): DemandeurReportRow[] {
  switch (reportId) {
    case "mes-demandes":
      return demandes.map((d) => ({
        reference: d.reference,
        date: d.date,
        materiel: materielsDemande(d),
        categorie: d.lignes[0]?.categorie || "—",
        quantite: quantiteDemande(d),
        direction: d.direction,
        service: d.service,
        priorite: d.priorite,
        statut: d.statut,
      }));
    case "mes-sorties":
      return sorties.map((s) => ({
        reference: s.reference,
        date: s.dateSortie,
        materiel: s.materiel,
        categorie: s.categorie,
        quantite: s.quantite,
        direction: s.direction,
        service: s.serviceDemandeur,
        beneficiaire: s.beneficiaire,
        statut: s.statut,
      }));
    case "materiels-recus":
      return sorties
        .filter((s) => s.statut === "Sortie effectuée")
        .map((s) => ({
          reference: s.reference,
          date: s.dateSortie,
          materiel: s.materiel,
          categorie: s.categorie,
          quantite: s.quantite,
          direction: s.direction,
          service: s.serviceDemandeur,
          beneficiaire: s.beneficiaire,
          statut: s.statut,
        }));
    case "mouvements-service":
      return [
        ...entrees.map((e) => ({
          reference: e.reference,
          type: "Entrée",
          date: e.dateEntree,
          materiel: e.materiel,
          categorie: e.categorie,
          quantite: e.quantite,
          direction: e.direction,
          service: e.service,
          statut: getStatutEntreeAffiche(e),
        })),
        ...sorties.map((s) => ({
          reference: s.reference,
          type: "Sortie",
          date: s.dateSortie,
          materiel: s.materiel,
          categorie: s.categorie,
          quantite: s.quantite,
          direction: s.direction,
          service: s.serviceDemandeur,
          beneficiaire: s.beneficiaire,
          statut: s.statut,
        })),
      ];
    default:
      return [];
  }
}

interface ReportFilterOptions {
  term: string;
  categorie: string;
  statut: string;
  direction: string;
  service: string;
  dateRange: string;
}

/** Applique les filtres (période, catégorie, statut, direction, service) */
function applyReportFilters(
  baseRows: DemandeurReportRow[],
  options: ReportFilterOptions
): DemandeurReportRow[] {
  const term = options.term.trim().toLowerCase();
  const reference = getReferenceDate();
  const days = parseInt(options.dateRange, 10) || 365;
  const cutoff = new Date(reference);
  cutoff.setDate(cutoff.getDate() - days);
  const cutoffIso = cutoff.toISOString().slice(0, 10);

  return baseRows.filter((row) => {
    const matchesSearch =
      !term ||
      row.reference.toLowerCase().includes(term) ||
      row.materiel.toLowerCase().includes(term);
    const matchesCategorie =
      options.categorie === "Toutes" || row.categorie === options.categorie;
    const matchesStatut =
      options.statut === "Tous" || row.statut === options.statut;
    const matchesDirection =
      options.direction === "Toutes" || row.direction === options.direction;
    const matchesService =
      options.service === "Tous" || row.service === options.service;
    const matchesPeriode = !row.date || row.date >= cutoffIso;
    return (
      matchesSearch &&
      matchesCategorie &&
      matchesStatut &&
      matchesDirection &&
      matchesService &&
      matchesPeriode
    );
  });
}

function DemandeurReports({ user }: { user?: User }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [typeFilter, setTypeFilter] = useState("Tous");
  const [dateRange, setDateRange] = useState("365");
  const [categorieFilter, setCategorieFilter] = useState("Toutes");
  const [statutFilter, setStatutFilter] = useState("Tous");
  const [directionFilter, setDirectionFilter] = useState("Toutes");
  const [serviceFilter, setServiceFilter] = useState("Tous");
  const [activeReport, setActiveReport] = useState<string | null>(null);

  // Données RÉELLES : demandes, sorties et arrivées lues sur le backend, dans
  // le même périmètre que les pages Demandes / Sorties / Réceptions.
  const dash = useDashboardLive(true);
  const demandes = dash.demandes;
  const sorties = sortiesPerimetre(dash.sorties, user);
  const mesEntrees = entreesPerimetre(dash.entrees, user);
  const orga = splitDepartementDemandeur(user?.department || "");

  /** Lignes du rapport sélectionné (données réelles de l'application) */
  const baseRows = useMemo(
    () => buildBaseRows(activeReport, demandes, sorties, mesEntrees),
    [activeReport, demandes, sorties, mesEntrees]
  );

  const filterOptions: ReportFilterOptions = {
    term: searchTerm,
    categorie: categorieFilter,
    statut: statutFilter,
    direction: directionFilter,
    service: serviceFilter,
    dateRange,
  };

  /** Filtres (période, catégorie, statut, direction, service, recherche) */
  const rows = useMemo(
    () => applyReportFilters(baseRows, filterOptions),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      baseRows,
      searchTerm,
      categorieFilter,
      statutFilter,
      directionFilter,
      serviceFilter,
      dateRange,
    ]
  );

  const categories = useMemo(
    () => ["Toutes", ...Array.from(new Set(baseRows.map((r) => r.categorie)))],
    [baseRows]
  );
  const statuts = useMemo(
    () => ["Tous", ...Array.from(new Set(baseRows.map((r) => r.statut)))],
    [baseRows]
  );
  const directions = useMemo(
    () => ["Toutes", ...Array.from(new Set(baseRows.map((r) => r.direction)))],
    [baseRows]
  );
  const services = useMemo(
    () => ["Tous", ...Array.from(new Set(baseRows.map((r) => r.service)))],
    [baseRows]
  );

  const filteredReports = DEMANDEUR_REPORTS.filter((report) => {
    const matchesSearch =
      !searchTerm.trim() ||
      report.name.toLowerCase().includes(searchTerm.trim().toLowerCase()) ||
      report.description.toLowerCase().includes(searchTerm.trim().toLowerCase());
    const matchesType = typeFilter === "Tous" || report.type === typeFilter;
    return matchesSearch && matchesType;
  });

  const getTypeIcon = (type: string) => {
    switch (type) {
      case "Demandes":
        return Clipboard;
      case "Sorties":
        return Inbox;
      case "Mouvements":
        return ArrowUpDown;
      default:
        return BarChart3;
    }
  };

  const getTypeColor = (type: string) => {
    switch (type) {
      case "Demandes":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400";
      case "Sorties":
        return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
      case "Mouvements":
        return "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400";
      default:
        return "bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400";
    }
  };

  const activeReportDef = DEMANDEUR_REPORTS.find((r) => r.id === activeReport);

  /**
   * Tableau à exporter pour un rapport donné. Les lignes proviennent des
   * données serveur (demandes / sorties / entrées du périmètre), filtrées par
   * les mêmes filtres que l'aperçu : PDF et Excel restent donc fidèles à
   * l'écran et à la base.
   */
  const construireTableauExport = (
    reportId: string | null
  ): TableauExport | null => {
    if (!reportId) return null;
    const target = DEMANDEUR_REPORTS.find((r) => r.id === reportId);
    if (!target) return null;

    const dateEdition = formatDateCourt(new Date().toISOString().slice(0, 10));

    if (reportId === "statistiques") {
      return {
        titre: target.name,
        sousTitre: `Synthese du perimetre — editee le ${dateEdition}`,
        colonnes: ["Indicateur", "Valeur"],
        lignes: [
          ["Mes demandes", demandes.length],
          [
            "Demandes en attente",
            demandes.filter((d) => d.statut === "En attente").length,
          ],
          [
            "Demandes validees",
            demandes.filter(
              (d) => d.statut === "Validée" || d.statut === "Sortie effectuée"
            ).length,
          ],
          ["Sorties de mon service", sorties.length],
          [
            "Sorties effectuees",
            sorties.filter((s) => s.statut === "Sortie effectuée").length,
          ],
          ["Entrees accessibles", mesEntrees.length],
        ],
        nomFichier: `${target.id}_${new Date().toISOString().slice(0, 10)}`,
      };
    }

    const rowsToExport = applyReportFilters(
      buildBaseRows(reportId, demandes, sorties, mesEntrees),
      filterOptions
    );
    const avecType = reportId === "mouvements-service";
    return {
      titre: target.name,
      sousTitre: `${rowsToExport.length} ligne(s) — edite le ${dateEdition}`,
      colonnes: [
        "Référence",
        ...(avecType ? ["Type"] : []),
        "Date",
        "Matériel",
        "Catégorie",
        "Quantité",
        "Direction",
        "Service",
        "Bénéficiaire",
        "Priorité",
        "Statut",
      ],
      lignes: rowsToExport.map((row) => [
        row.reference,
        ...(avecType ? [row.type || "—"] : []),
        formatDateCourt(row.date),
        row.materiel,
        row.categorie,
        row.quantite,
        row.direction,
        row.service,
        row.beneficiaire || "—",
        row.priorite || "—",
        row.statut,
      ]),
      nomFichier: `${target.id}_${new Date().toISOString().slice(0, 10)}`,
    };
  };

  const exporterPdf = (reportId?: string) => {
    const tableau = construireTableauExport(reportId || activeReport);
    if (!tableau) return;
    try {
      genererPdfTableau(tableau);
    } catch (error) {
      console.error("Erreur lors de l'export PDF du rapport", error);
    }
  };

  const exporterExcel = (reportId?: string) => {
    const tableau = construireTableauExport(reportId || activeReport);
    if (!tableau) return;
    genererExcelTableau(tableau).catch((error) => {
      console.error("Erreur lors de l'export Excel du rapport", error);
    });
  };

  const resetFilters = () => {
    setSearchTerm("");
    setCategorieFilter("Toutes");
    setStatutFilter("Tous");
    setDirectionFilter("Toutes");
    setServiceFilter("Tous");
    setDateRange("365");
  };

  const statCards = [
    {
      label: "Rapports disponibles",
      value: DEMANDEUR_REPORTS.length,
      icon: FileText,
      iconClass:
        "bg-blue-100 text-blue-600 rounded-lg dark:bg-blue-900/30 dark:text-blue-400",
    },
    {
      label: "Mes demandes",
      value: demandes.length,
      icon: Clipboard,
      iconClass:
        "bg-orange-100 text-orange-600 rounded-lg dark:bg-orange-900/30 dark:text-orange-400",
    },
    {
      label: "Entrées accessibles",
      value: mesEntrees.length,
      icon: ArrowDownToLine,
      iconClass:
        "bg-cyan-100 text-cyan-600 rounded-lg dark:bg-cyan-900/30 dark:text-cyan-400",
    },
    {
      label: "Sorties de mon service",
      value: sorties.length,
      icon: ArrowUpDown,
      iconClass:
        "bg-green-100 text-green-600 rounded-lg dark:bg-green-900/30 dark:text-green-400",
    },
  ];

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl sm:text-3xl tracking-tight mb-2 text-foreground">
          Rapports
        </h1>
        <p className="text-muted-foreground text-sm sm:text-base">
          Consultez les rapports auxquels votre rôle vous donne accès
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          Périmètre : {orga.direction} / {orga.service}
        </p>
      </div>

      {dash.messageErreur && (
        <p className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm text-muted-foreground">
          {dash.messageErreur}
        </p>
      )}

      {/* Indicateurs */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 md:grid-cols-2 lg:grid-cols-4">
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
                  <div className="text-sm text-muted-foreground">
                    {card.label}
                  </div>
                  <div className="text-xl text-card-foreground">
                    {card.value}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Filtres */}
      <div className="cm-panel cm-panel-solid rounded-lg p-4 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Rechercher un rapport, une référence, un matériel..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring focus:border-transparent"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring"
            >
              <option value="Tous">Tous les types</option>
              <option value="Demandes">Demandes</option>
              <option value="Sorties">Sorties</option>
              <option value="Mouvements">Mouvements</option>
              <option value="Statistiques">Statistiques</option>
            </select>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="px-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring"
            >
              <option value="7">7 derniers jours</option>
              <option value="30">30 derniers jours</option>
              <option value="90">90 derniers jours</option>
              <option value="365">Cette année</option>
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs text-muted-foreground mb-1">
              Catégorie
            </label>
            <select
              value={categorieFilter}
              onChange={(e) => setCategorieFilter(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm"
            >
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs text-muted-foreground mb-1">
              Statut
            </label>
            <select
              value={statutFilter}
              onChange={(e) => setStatutFilter(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm"
            >
              {statuts.map((s) => (
                <option key={s} value={s}>
                  {s}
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
              onChange={(e) => setDirectionFilter(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm"
            >
              {directions.map((d) => (
                <option key={d} value={d}>
                  {d}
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
              onChange={(e) => setServiceFilter(e.target.value)}
              className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm"
            >
              {services.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            onClick={resetFilters}
            className="inline-flex items-center gap-2 px-3 py-2 border border-border rounded-lg text-sm text-muted-foreground hover:bg-muted transition-colors"
          >
            <Filter className="h-4 w-4" />
            Réinitialiser les filtres
          </button>
        </div>
      </div>

      {/* Liste des rapports */}
      <div className="cm-panel cm-panel-solid rounded-lg">
        <div className="p-4 sm:p-6 border-b border-border">
          <h3 className="text-base sm:text-lg text-card-foreground">
            Rapports disponibles ({filteredReports.length})
          </h3>
        </div>
        <div className="p-4 sm:p-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filteredReports.map((report) => {
            const Icon = getTypeIcon(report.type);
            return (
              <div
                key={report.id}
                className="border border-border rounded-lg p-4 hover:bg-muted/30 transition-colors"
              >
                <div className="flex items-start gap-3 mb-3">
                  <Icon className="h-5 w-5 mt-1 text-primary" />
                  <div className="flex-1 min-w-0">
                    <h4 className="text-sm text-card-foreground">
                      {report.name}
                    </h4>
                    <p className="text-xs text-muted-foreground mt-1">
                      {report.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 mb-4">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs ${getTypeColor(
                      report.type
                    )}`}
                  >
                    {report.type}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={() => setActiveReport(report.id)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    Consulter
                  </button>
                  <button
                    onClick={() => exporterPdf(report.id)}
                    className="inline-flex items-center gap-1 px-2 py-1.5 text-xs border border-border rounded-lg hover:bg-muted transition-colors"
                    title="Télécharger le rapport en PDF"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    PDF
                  </button>
                  <button
                    onClick={() => exporterExcel(report.id)}
                    className="inline-flex items-center gap-1 px-2 py-1.5 text-xs border border-border rounded-lg hover:bg-muted transition-colors"
                    title="Télécharger le rapport en Excel (.xlsx)"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Excel
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Aperçu du rapport sélectionné */}
      {activeReport && activeReportDef && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="cm-modal border bg-popover w-full max-w-4xl max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between p-6 border-b border-border">
              <div>
                <h3 className="text-lg text-card-foreground flex items-center gap-2">
                  <FileText className="h-5 w-5 text-primary" />
                  {activeReportDef.name}
                </h3>
                <p className="text-xs text-muted-foreground mt-1">
                  {activeReportDef.description} — {rows.length} ligne(s)
                </p>
              </div>
              <button
                onClick={() => setActiveReport(null)}
                className="text-muted-foreground hover:text-foreground transition-colors"
                aria-label="Fermer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="p-6">
              {activeReport === "statistiques" ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  {[
                    { label: "Mes demandes", value: demandes.length },
                    {
                      label: "Demandes en attente",
                      value: demandes.filter((d) => d.statut === "En attente")
                        .length,
                    },
                    {
                      label: "Demandes validées",
                      value: demandes.filter(
                        (d) =>
                          d.statut === "Validée" ||
                          d.statut === "Sortie effectuée"
                      ).length,
                    },
                    {
                      label: "Sorties de mon service",
                      value: sorties.length,
                    },
                    {
                      label: "Sorties effectuées",
                      value: sorties.filter(
                        (s) => s.statut === "Sortie effectuée"
                      ).length,
                    },
                    { label: "Entrées accessibles", value: mesEntrees.length },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex items-center justify-between p-4 border border-border rounded-lg bg-muted/20"
                    >
                      <span className="text-sm text-muted-foreground">
                        {item.label}
                      </span>
                      <span className="text-lg text-card-foreground">
                        {item.value}
                      </span>
                    </div>
                  ))}
                </div>
              ) : rows.length === 0 ? (
                <div className="text-center py-10 text-sm text-muted-foreground">
                  Aucune donnée ne correspond aux filtres sélectionnés.
                </div>
              ) : (
                <div className="overflow-x-auto border border-border rounded-lg">
                  <table className="w-full" data-report-export>
                    <thead>
                      <tr className="border-b border-border bg-muted/20">
                        <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                          Référence
                        </th>
                        {activeReport === "mouvements-service" && (
                          <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                            Type
                          </th>
                        )}
                        <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                          Date
                        </th>
                        <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                          Matériel
                        </th>
                        <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                          Qté
                        </th>
                        <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                          Statut
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((row, index) => (
                        <tr
                          key={`${row.reference}-${index}`}
                          className="border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors"
                        >
                          <td className="py-2 px-3 text-sm font-mono text-card-foreground">
                            {row.reference}
                          </td>
                          {activeReport === "mouvements-service" && (
                            <td className="py-2 px-3 text-sm text-card-foreground">
                              {row.type}
                            </td>
                          )}
                          <td className="py-2 px-3 text-sm text-card-foreground whitespace-nowrap">
                            {formatDateCourt(row.date)}
                          </td>
                          <td className="py-2 px-3 text-sm text-card-foreground max-w-[220px] truncate">
                            {row.materiel}
                          </td>
                          <td className="py-2 px-3 text-sm text-card-foreground">
                            {row.quantite}
                          </td>
                          <td className="py-2 px-3 text-sm text-card-foreground">
                            {row.statut}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-3 p-6 border-t border-border">
              <button
                onClick={() => setActiveReport(null)}
                className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors"
              >
                Fermer
              </button>
              <div className="flex-1" />
              <button
                onClick={() => exporterPdf()}
                data-guide="rapport-consulter"
                className="inline-flex items-center gap-2 px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors"
              >
                <Printer className="h-4 w-4" />
                Exporter PDF
              </button>
              <button
                onClick={() => exporterExcel()}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors"
              >
                <Download className="h-4 w-4" />
                Exporter Excel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}