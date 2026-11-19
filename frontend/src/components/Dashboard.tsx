import {
  TrendingUp,
  AlertTriangle,
  Package,
  Building,
  Clipboard,
  Shield,
  Check,
  ChevronRight,
  BookOpen,
  Euro,
  BarChart3,
  Hash,
  ArrowDownToLine,
  ArrowUpFromLine,
  Inbox,
  Hourglass,
  ClipboardCheck,
  RefreshCw,
} from "lucide-react";
import { useEffect, useState, type CSSProperties } from "react";
import { User } from "../App";
import { AllEquipmentModal } from "./AllEquipmentModal";
import {
  getStatistiquesSorties,
  sortiesPerimetre,
  entreesPerimetre,
  getStatutEntreeAffiche,
  statutEntreeBadge,
  ActivityItem,
} from "../lib/movements";
import {
  useDashboardLive,
  construireActiviteRecente,
  moisCourant,
  entreeDuMois,
  type DashboardLive,
} from "../lib/useDashboardLive";
import { Message } from "./ui/message";
import {
  getStatsDemandes,
  getActiviteDemandeur,
  getRepartitionDemandes,
} from "../lib/demandes";
import { MaterialOption } from "../lib/api";
import {
  useMaterialsLive,
  UseMaterialsLiveResult,
} from "../lib/useMaterialsLive";
import { formatDelaiSyncExact } from "../lib/lastSync";
import { Button } from "./ui/button";

function getActivityIcon(type: ActivityItem["type"]) {
  switch (type) {
    case "demande":
      return Clipboard;
    case "validation":
      return ClipboardCheck;
    case "preparation":
      return Inbox;
    case "sortie":
      return ArrowUpFromLine;
    case "entree":
    default:
      return ArrowDownToLine;
  }
}

// ---------------------------------------------------------------------------
// Espace Demandeur : vue d'ensemble de SES demandes, équipements et mouvements
// ---------------------------------------------------------------------------
function DemandeurDashboard({
  user,
  live,
  dash,
}: {
  user?: User;
  /** Stock réel lu par le hook partagé useMaterialsLive (UN SEUL appel par écran). */
  live: UseMaterialsLiveResult;
  /** Journal réel (demandes, sorties, entrées) lu sur le backend Strapi. */
  dash: DashboardLive;
}) {
  // Aucune donnée de démonstration : demandes, sorties et entrées viennent de
  // la base. Le serveur restreint déjà les demandes du demandeur à sa personne
  // / sa direction (contrôleur demande) et les sorties au même périmètre.
  const demandes = dash.demandes;
  const stats = getStatsDemandes(demandes);
  const mesSorties = sortiesPerimetre(dash.sorties, user);
  const statsSorties = getStatistiquesSorties(mesSorties);
  // Entrées du périmètre : la page Réceptions et le mini-journal affichent
  // exactement les mêmes lignes.
  const mesEntrees = entreesPerimetre(dash.entrees, user);

  // Stock RÉEL alimenté en quasi temps réel par le hook partagé useMaterialsLive
  const {
    materials: materiels,
    isInitialError,
    isRefreshing,
    messageErreur,
    derniereSync,
    refresh,
  } = live;

  // Matériels reçus (sorties effectuées dans mon périmètre)
  const materielsRecus = mesSorties
    .filter((s) => s.statut === "Sortie effectuée")
    .reduce((sum, s) => sum + (s.quantite || 0), 0);

  // Équipements disponibles dans le stock : total des quantités des matériels
  // réellement en stock
  const equipementsDisponibles = materiels
    .filter((m) => (m.statut ?? "en_stock") === "en_stock")
    .reduce((somme, m) => somme + (m.quantiteStock ?? 0), 0);

  // Entrées récentes consultables (signées / en cours de signature)
  const entreesRecentes = mesEntrees.filter((e) => {
    const statut = getStatutEntreeAffiche(e);
    return statut === "Validée" || statut === "Partiellement signée";
  }).length;

  // Alertes : demandes en attente + entrées rejetées
  const alertes =
    stats.enAttente +
    mesEntrees.filter((e) => getStatutEntreeAffiche(e) === "Rejetée").length;

  const activites = getActiviteDemandeur(demandes, mesSorties);
  const repartition = getRepartitionDemandes(demandes);

  const cards = [
    {
      label: "Mes demandes",
      value: stats.total,
      icon: Clipboard,
      kpiAccent: "oklch(0.62 0.19 258)",
      iconClass:
        "bg-blue-100 text-blue-600 rounded-lg dark:bg-blue-900/30 dark:text-blue-400",
      foot: "Demandes de mon périmètre",
    },
    {
      label: "Demandes en attente",
      value: stats.enAttente,
      icon: Hourglass,
      kpiAccent: "oklch(0.7 0.19 45)",
      iconClass:
        "bg-orange-100 text-orange-600 rounded-lg dark:bg-orange-900/30 dark:text-orange-400",
      foot: "En attente de validation",
    },
    {
      label: "Demandes validées",
      value: stats.validees,
      icon: Check,
      kpiAccent: "oklch(0.68 0.17 150)",
      iconClass:
        "bg-green-100 text-green-600 rounded-lg dark:bg-green-900/30 dark:text-green-400",
      foot: "Validées par le responsable",
    },
    {
      label: "Matériels reçus",
      value: materielsRecus,
      icon: Inbox,
      kpiAccent: "oklch(0.6 0.22 300)",
      iconClass:
        "bg-purple-100 text-purple-600 rounded-lg dark:bg-purple-900/30 dark:text-purple-400",
      foot: "Unités reçues par mon service",
    },
    {
      label: "Sorties du mois",
      value: statsSorties.duMois,
      icon: ArrowUpFromLine,
      kpiAccent: "oklch(0.55 0.21 272)",
      iconClass:
        "bg-indigo-100 text-indigo-600 rounded-lg dark:bg-indigo-900/30 dark:text-indigo-400",
      foot: statsSorties.moisLabel,
    },
    {
      label: "Équipements disponibles",
      value: equipementsDisponibles,
      icon: Package,
      kpiAccent: "oklch(0.66 0.15 210)",
      iconClass:
        "bg-cyan-100 text-cyan-600 rounded-lg dark:bg-cyan-900/30 dark:text-cyan-400",
      foot: "Disponibles à la demande",
    },
    {
      label: "Entrées récentes",
      value: entreesRecentes,
      icon: ArrowDownToLine,
      kpiAccent: "oklch(0.65 0.13 185)",
      iconClass:
        "bg-teal-100 text-teal-600 rounded-lg dark:bg-teal-900/30 dark:text-teal-400",
      foot: "Entrées consultables",
    },
    {
      label: "Alertes",
      value: alertes,
      icon: AlertTriangle,
      kpiAccent: "oklch(0.62 0.21 25)",
      iconClass:
        "bg-red-100 text-red-600 rounded-lg dark:bg-red-900/30 dark:text-red-400",
      foot: "À traiter en priorité",
    },
  ];

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
      {(messageErreur || isInitialError) && (
        <Message variant="warning">
          {messageErreur ||
            "Stock momentanément indisponible (serveur injoignable) — l'indicateur « Équipements disponibles » est incomplet."}
        </Message>
      )}

      {dash.messageErreur && (
        <Message variant="warning">{dash.messageErreur}</Message>
      )}

      {/* En-tête : bandeau d'accueil qui pose le contexte de l'espace */}
      <section className="cm-panel cm-panel-solid relative overflow-hidden rounded-xl p-4 sm:p-6">
        <span
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 w-1 bg-gradient-to-b from-emerald-400/80 via-emerald-500/40 to-transparent"
        />
        <div className="flex flex-col gap-4 pl-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="cm-eyebrow cm-eyebrow-accent mb-1.5">Espace demandeur</p>
            <h1 className="cm-title text-2xl sm:text-3xl mb-1.5">
              Tableau de Bord
            </h1>
            <p className="cm-subtitle text-sm sm:text-base">
              Bonjour {user?.name || ""} — vue d'ensemble de vos demandes,
              équipements et mouvements
            </p>
          </div>
          <div className="flex items-center gap-2 sm:flex-col sm:items-end">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-muted/50 px-2.5 py-1 text-[11px] text-muted-foreground whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden />
              {derniereSync
                ? formatDelaiSyncExact(derniereSync)
                : "Non synchronisé"}
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void refresh()}
              disabled={isRefreshing}
              className="gap-1.5"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`}
              />
              Rafraîchir
            </Button>
          </div>
        </div>
      </section>

      {/* Indicateurs */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 md:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="cm-kpi transition-transform duration-150 hover:-translate-y-0.5"
              style={
                { ["--cm-kpi-accent" as string]: card.kpiAccent } as CSSProperties
              }
            >
              <div className="flex items-start gap-3">
                <span className={`cm-kpi-icon ${card.iconClass}`}>
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <div className="cm-kpi-body">
                  <span className="cm-metric-label truncate">{card.label}</span>
                  <span className="cm-kpi-value">{card.value}</span>
                  <span className="cm-kpi-foot text-xs text-muted-foreground truncate hidden sm:block">
                    {card.foot}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Activités récentes + état des demandes */}
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Mes activités récentes */}
        <div className="lg:col-span-2 cm-panel cm-panel-solid rounded-lg">
          <div className="p-4 sm:p-6 border-b border-border">
            <h3 className="cm-title text-base sm:text-lg">
              Mes activités récentes
            </h3>
            <p className="cm-subtitle mt-1">
              Dernières demandes, validations et sorties de mon périmètre
            </p>
          </div>
          <div className="p-4 sm:p-6">
            {activites.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
                <Clipboard className="h-8 w-8 opacity-40" aria-hidden />
                Aucune activité récente.
              </div>
            ) : (
              <ol className="relative space-y-3 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-border">
                {activites.map((item, index) => {
                  const Icon = getActivityIcon(item.type);
                  return (
                    <li
                      key={index}
                      className="relative flex items-start gap-3 rounded-lg p-1.5 -mx-1.5 transition-colors duration-150 hover:bg-muted/50"
                    >
                      <span className="relative z-[1] flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full border border-border bg-card">
                        <Icon className="h-4 w-4 text-muted-foreground" aria-hidden />
                      </span>
                      <div className="flex-1 min-w-0 pt-0.5">
                        <div className="flex items-start justify-between gap-3">
                          <span className="text-sm font-medium text-card-foreground truncate">
                            {item.label}
                          </span>
                          <span className="text-[11px] text-muted-foreground whitespace-nowrap tabular-nums">
                            {new Date(item.date).toLocaleDateString("fr-FR")}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground truncate">
                          {item.detail}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </div>

        {/* État de mes demandes */}
        <div className="cm-panel cm-panel-solid rounded-lg">
          <div className="p-4 sm:p-6 border-b border-border">
            <h3 className="cm-title text-base sm:text-lg">
              État de mes demandes
            </h3>
            <p className="cm-subtitle mt-1">
              Répartition par statut
            </p>
          </div>
          <div className="p-4 sm:p-6 space-y-4">
            {repartition.length === 0 ? (
              <div className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
                <Inbox className="h-8 w-8 opacity-40" aria-hidden />
                Aucune demande pour le moment.
              </div>
            ) : (
              repartition.map((row) => (
                <div key={row.statut} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <span className="flex min-w-0 items-center gap-2 text-card-foreground">
                      <span
                        className={`h-2 w-2 shrink-0 rounded-full ${row.color}`}
                        aria-hidden
                      />
                      <span className="truncate">{row.statut}</span>
                    </span>
                    <span className="shrink-0 tabular-nums text-muted-foreground">
                      <span className="font-semibold text-foreground">
                        {row.count}
                      </span>{" "}
                      · {row.percent}%
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                    <div
                      className={`h-full ${row.color} rounded-full transition-[width] duration-500 ease-out`}
                      style={{ width: `${row.percent}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function Dashboard({ user }: { user?: User }) {
  const [showAllEquipmentModal, setShowAllEquipmentModal] = useState(false);

  // Stock RÉEL : UN SEUL hook partagé, appelé SANS CONDITION — un retour
  // anticipé placé avant un hook violerait la règle des hooks React (l'arbre
  // casserait si le rôle de l'utilisateur changeait entre deux rendus).
  const live = useMaterialsLive();
  const {
    materials: materiels,
    isInitialError,
    isRefreshing,
    messageErreur,
    derniereSync,
    refresh,
  } = live;

  // Fonctionnalité : espace dédié au profil Demandeur
  const isDemandeur = user?.role === "demandeur";

  // Données RÉELLES du tableau de bord (journal, sorties, demandes, référentiel).
  // Appelé sans condition pour respecter la règle des hooks : l'écran Demandeur
  // lit lui aussi la base (demandes, sorties, arrivées de sa direction).
  const dash = useDashboardLive(true);

  if (isDemandeur) {
    return <DemandeurDashboard user={user} live={live} dash={dash} />;
  }

  const { entrees, sorties, demandes, nbFournisseurs } = dash;

  // Matériels en stock recalculés sur les mêmes données réelles que Equipment.tsx
  const materielsEnStock = materiels
    .filter((m) => (m.statut ?? "en_stock") === "en_stock")
    .reduce((somme, m) => somme + (m.quantiteStock ?? 0), 0);

  // Valeur totale inventaire calculée sur les matériels réels
  const valeurInventaire = materiels.reduce(
    (somme, m) => somme + (m.valeurUnitaire ?? 0) * (m.quantiteStock ?? 1),
    0
  );

  // Indicateurs dérivés des données Strapi -----------------------------------
  const mois = moisCourant();
  const entreesMois = entrees.filter((e) => entreeDuMois(e, mois)).length;
  const entreesValidees = entrees.filter(
    (e) => getStatutEntreeAffiche(e) === "Validée"
  ).length;
  const entreesRejetees = entrees.filter(
    (e) => getStatutEntreeAffiche(e) === "Rejetée"
  ).length;
  const scoreConformite =
    entrees.length > 0
      ? Math.round((entreesValidees / entrees.length) * 100)
      : null;

  // Alertes de stock : ruptures, matériels en maintenance et entrées rejetées.
  const ruptures = materiels.filter((m) => (m.quantiteStock ?? 0) <= 0).length;
  const enMaintenance = materiels.filter((m) => m.statut === "maintenance").length;
  const alertes = ruptures + enMaintenance + entreesRejetees;

  // Nomenclatures = codes réellement utilisés par les fiches matériel
  // (repli sur les catégories quand aucune nomenclature n'est renseignée).
  const codesNomenclature = new Set(
    materiels.map((m) => m.nomenclature).filter((c): c is string => !!c)
  );
  const nomenclatures =
    codesNomenclature.size > 0
      ? codesNomenclature.size
      : new Set(materiels.map((m) => m.categorie).filter((c): c is string => !!c))
          .size;

  const recentActivity = construireActiviteRecente(entrees, sorties, demandes);

  const nombre = (valeur: number) => valeur.toLocaleString("fr-FR");
  const chargement = dash.isLoading;

  // Dernières entrées du journal : les plus récentes lues sur le serveur.
  const dernieresEntrees = [...entrees]
    .sort((a, b) => (a.dateEntree < b.dateEntree ? 1 : -1))
    .slice(0, 5);

  // Indicateurs de pilotage : chaque carte porte son propre accent coloré,
  // appliqué par variable CSS (--cm-kpi-accent) — jamais un aplat saturé.
  const indicateurs = [
    {
      label: "Entrées Journal",
      value: chargement ? "…" : nombre(entrees.length),
      icon: BookOpen,
      kpiAccent: "oklch(0.62 0.19 258)",
      foot: `${nombre(entreesMois)} ce mois · ${nombre(entreesValidees)} validées`,
    },
    {
      label: "Valeur Inventaire",
      value: `${valeurInventaire.toLocaleString("fr-FR")} Ar`,
      icon: Euro,
      kpiAccent: "oklch(0.66 0.15 210)",
      foot: "Valorisation complète",
    },
    {
      label: "Matériels en Stock",
      value: String(materielsEnStock),
      icon: Package,
      kpiAccent: "oklch(0.68 0.17 150)",
      foot: "Disponibles distribution",
    },
    {
      label: "Score Conformité",
      value: chargement ? "…" : scoreConformite === null ? "—" : `${scoreConformite}%`,
      icon: Shield,
      kpiAccent: "oklch(0.7 0.19 45)",
      foot: "Audit & Traçabilité",
    },
  ];

  // Indicateurs secondaires : même grammaire, densité réduite.
  const indicateursSecondaires = [
    {
      label: "Entrées Mois",
      value: chargement ? "…" : nombre(entreesMois),
      icon: TrendingUp,
      kpiAccent: "oklch(0.68 0.17 150)",
    },
    {
      label: "Fournisseurs",
      value: chargement || nbFournisseurs === null ? "…" : nombre(nbFournisseurs),
      icon: Building,
      kpiAccent: "oklch(0.62 0.19 258)",
    },
    {
      label: "Nomenclatures",
      value: nombre(nomenclatures),
      icon: Hash,
      kpiAccent: "oklch(0.6 0.22 300)",
    },
    {
      label: "Alertes",
      value: nombre(alertes),
      icon: AlertTriangle,
      kpiAccent: "oklch(0.7 0.19 45)",
    },
  ];

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="cm-eyebrow cm-eyebrow-accent mb-1.5">Pilotage</p>
          <h1 className="cm-title text-2xl sm:text-3xl mb-2">
            Tableau de Bord
          </h1>
          <p className="cm-subtitle">
            Vue d'ensemble du système de comptabilité matière avec traçabilité
            complète
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-xs text-muted-foreground hidden lg:inline whitespace-nowrap">
            {derniereSync
              ? formatDelaiSyncExact(derniereSync)
              : "Non synchronisé"}
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              void refresh();
              void dash.refresh();
            }}
            disabled={isRefreshing || dash.isRefreshing}
            className="gap-1.5"
          >
            <RefreshCw
              className={`h-3.5 w-3.5 ${
                isRefreshing || dash.isRefreshing ? "animate-spin" : ""
              }`}
            />
            Rafraîchir
          </Button>
        </div>
      </div>

      {(messageErreur || isInitialError || dash.messageErreur) && (
        <Message variant="warning">
          {messageErreur ||
            dash.messageErreur ||
            "Stock momentanément indisponible (serveur injoignable) — indicateurs de stock incomplets."}
        </Message>
      )}

      {/* Key Metrics Cards */}
      <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-2 lg:grid-cols-4">
        {indicateurs.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="cm-kpi"
              style={
                { ["--cm-kpi-accent" as string]: card.kpiAccent } as CSSProperties
              }
            >
              <div className="flex items-start gap-3">
                <span className="cm-kpi-icon">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <div className="cm-kpi-body">
                  <span className="cm-metric-label truncate">{card.label}</span>
                  <span className="cm-kpi-value">{card.value}</span>
                  <span className="cm-kpi-foot text-xs text-muted-foreground truncate hidden sm:block">
                    {card.foot}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Secondary Metrics */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        {indicateursSecondaires.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              className="cm-kpi cm-kpi-compact"
              style={
                { ["--cm-kpi-accent" as string]: card.kpiAccent } as CSSProperties
              }
            >
              <div className="flex items-center gap-3">
                <span className="cm-kpi-icon">
                  <Icon className="h-4 w-4" aria-hidden />
                </span>
                <div className="cm-kpi-body">
                  <span className="cm-metric-label truncate">{card.label}</span>
                  <span className="cm-kpi-value text-xl">{card.value}</span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Activité récente */}
      <div className="cm-panel cm-panel-solid rounded-lg">
        <div className="p-6 border-b border-border">
          <h3 className="cm-title text-lg">Activité récente</h3>
          <p className="cm-subtitle mt-1">
            Demandes créées et validées, matériels préparés, sorties
            effectuées et dernières entrées enregistrées
          </p>
        </div>
        <div className="p-6 space-y-4">
          {recentActivity.length === 0 && (
            <div className="text-center py-8 text-sm text-muted-foreground">
              {dash.isLoading
                ? "Chargement de l'activité…"
                : "Aucune activité enregistrée pour le moment."}
            </div>
          )}
          {recentActivity.map((item, index) => {
            const Icon = getActivityIcon(item.type);
            return (
              <div key={index} className="flex items-start gap-3">
                <Icon className="h-8 w-8 p-2 bg-blue-100 text-blue-600 rounded-lg dark:bg-blue-900/30 dark:text-blue-400 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-card-foreground">
                      {item.label}
                    </span>
                    <span className="text-xs text-muted-foreground whitespace-nowrap">
                      {new Date(item.date).toLocaleDateString("fr-FR")}
                    </span>
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {item.detail}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Recent Journal Entries with Enhanced Traceability */}
      <div className="cm-panel cm-panel-solid rounded-lg">
        <div className="p-6 border-b border-border">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg text-card-foreground">
                Dernières Entrées Journal
              </h3>
              <p className="text-sm text-muted-foreground mt-1">
                Mouvements récents avec pièces justificatives et traçabilité
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setShowAllEquipmentModal(true)}
                className="group relative inline-flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-primary to-primary/90 text-primary-foreground rounded-lg shadow-lg shadow-primary/25 hover:shadow-xl hover:shadow-primary/40 hover:scale-105 active:scale-95 transition-all duration-200 transform-gpu overflow-hidden text-sm"
              >
                <div className="absolute inset-0 bg-gradient-to-r from-white/0 to-white/10 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
                <BookOpen className="h-4 w-4 group-hover:rotate-12 transition-transform duration-200" />
                <span className="relative font-medium">Journal Complet</span>
                <ChevronRight className="h-4 w-4 group-hover:translate-x-1 transition-transform duration-200" />
                <div className="absolute inset-0 border border-white/20 rounded-lg opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
              </button>
            </div>
          </div>
        </div>
        <div className="p-6">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    N° Ordre
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Désignation
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    P.J.
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Origine
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Espèce
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Valeur
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Statut
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Date
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {dernieresEntrees.length === 0 && (
                  <tr>
                    <td
                      colSpan={9}
                      className="py-8 text-center text-sm text-muted-foreground"
                    >
                      {dash.isLoading
                        ? "Chargement des entrées…"
                        : "Aucune entrée enregistrée en base."}
                    </td>
                  </tr>
                )}
                {dernieresEntrees.map((entree) => {
                  const statut = getStatutEntreeAffiche(entree);
                  const piece =
                    entree.numeroFacture ||
                    entree.documents?.[0]?.nom ||
                    entree.admin?.pieceJustificative ||
                    "—";
                  const espece =
                    entree.categorie && entree.categorie !== "—"
                      ? entree.categorie
                      : entree.lignes?.[0]?.espece || "—";
                  return (
                    <tr
                      key={entree.id}
                      className="border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors"
                    >
                      <td className="py-3 px-4 text-sm text-card-foreground font-mono">
                        {entree.reference || "—"}
                      </td>
                      <td className="py-3 px-4 text-sm text-card-foreground max-w-[200px] truncate">
                        {entree.materiel || "—"}
                      </td>
                      <td className="py-3 px-4 text-sm text-card-foreground font-mono">
                        {piece}
                      </td>
                      <td className="py-3 px-4 text-sm text-card-foreground max-w-[150px] truncate">
                        {entree.fournisseur || "—"}
                      </td>
                      <td className="py-3 px-4 text-sm text-card-foreground">
                        {espece}
                      </td>
                      <td className="py-3 px-4 text-sm text-card-foreground font-semibold">
                        {(entree.total ?? 0).toLocaleString("fr-FR")} Ar
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-xs ${statutEntreeBadge(
                            statut
                          )}`}
                        >
                          {statut}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-sm text-card-foreground">
                        {entree.dateEntree
                          ? new Date(entree.dateEntree).toLocaleDateString("fr-FR")
                          : "—"}
                      </td>
                      <td className="py-3 px-4">
                        <button className="inline-flex items-center gap-1 px-2 py-1 text-xs text-primary hover:bg-primary/10 rounded transition-colors">
                          <BarChart3 className="h-3 w-3" />
                          Détails
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* All Equipment Modal */}
      <AllEquipmentModal
        isOpen={showAllEquipmentModal}
        onClose={() => setShowAllEquipmentModal(false)}
        materials={materiels}
        isLoading={live.isLoading}
        isInitialError={isInitialError}
      />
    </div>
  );
}
