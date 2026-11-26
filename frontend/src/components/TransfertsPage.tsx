import { useEffect, useMemo, useState } from "react";
import {
  ArrowLeftRight,
  Search,
  SlidersHorizontal,
  Plus,
  Eye,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  Clock,
  Package,
  CalendarDays,
  RotateCcw,
  BadgeCheck,
  ArrowDownLeft,
  ArrowUpRight,
} from "lucide-react";
import { User } from "../App";
import { entreeRecords, EntreeRecord } from "../lib/movements";
import { fetchEntrees, fetchTransferts, fetchDirections, type RefOption } from "../lib/api";
import { getEntreesTransfert } from "../lib/transfers";
import {
  TransfertRecord,
  calculerStock,
  fusionnerTransferts,
  getStatistiquesTransferts,
  getStatutTransfertAffiche,
  directionDestinataireDe,
  validationsAttendues,
  getValidationCount,
  listerTransferts,
  statutTransfertBadge,
  transfertsDeDirection,
  libellesDirectionUtilisateur,
  libelleDeDirection,
} from "../lib/transferts";
import { NewTransfertPage } from "./NewTransfertPage";
import { TransfertDetailModal } from "./TransfertDetailModal";
import { Message } from "./ui/message";

const PAGE_SIZE = 6;

const STATUTS_AFFICHAGE = ["En attente", "Validée"];

interface TransfertsPageProps {
  user?: User;
  /** Transfert à ouvrir en fiche dès l'arrivée sur la page (clic sur une
   *  notification de transfert). */
  cible?: { documentId?: string; reference?: string } | null;
  /** Appelé une fois la fiche ouverte, pour que le parent oublie la cible. */
  onCibleOuverte?: () => void;
}

/**
 * Page « Transferts » — rubrique indépendante de la page Entrées.
 *
 * Un transfert déplace un matériel déjà enregistré vers une AUTRE Direction :
 * pas de sortie, pas de nouvelle entrée, seulement la mise à jour du stock et
 * une traçabilité complète (3 validations obligatoires).
 */
export function TransfertsPage({
  user,
  cible,
  onCibleOuverte,
}: TransfertsPageProps) {
  const [showNewForm, setShowNewForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [searchOpen, setSearchOpen] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState("Tous");
  const [directionFilter, setDirectionFilter] = useState("Toutes");
  const [dateDebut, setDateDebut] = useState("");
  const [dateFin, setDateFin] = useState("");
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<TransfertRecord | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [flash, setFlash] = useState("");
  const [sens, setSens] = useState<"tous" | "arrivee" | "sortie">("tous");

  // Données : transferts (local) + entrées (pour le stock consolidé)
  const [records, setRecords] = useState<TransfertRecord[]>(() =>
    listerTransferts()
  );
  const [entrees, setEntrees] = useState<EntreeRecord[]>([
    ...getEntreesTransfert(),
    ...entreeRecords,
  ]);
  // Référentiel : rapproche l'abréviation du département (« DRH ») du nom
  // complet porté par les transferts.
  const [directionsRef, setDirectionsRef] = useState<RefOption[]>([]);

  // L'administrateur est en consultation seule : il ne crée pas de transfert.
  const canCreate =
    !!user &&
    user.role !== "depositaire" &&
    user.role !== "logistique" &&
    user.role !== "admin";

  // Liste = transferts EN BASE ∪ traces historiques locales (référence doublon
  // résolu par la version serveur).
  const chargerTransferts = () => {
    fetchTransferts()
      .then((serveur) => {
        setRecords(fusionnerTransferts(listerTransferts(), serveur || []));
      })
      .catch(() => {
        setRecords(listerTransferts());
      });
  };

  const recharger = () => {
    chargerTransferts();
    fetchEntrees().then((data) => {
      setEntrees([
        ...getEntreesTransfert(),
        ...(data && data.length > 0 ? data : entreeRecords),
      ]);
    });
  };

  useEffect(() => {
    let cancelled = false;
    chargerTransferts();
    fetchEntrees().then((data) => {
      if (cancelled) return;
      setEntrees([
        ...getEntreesTransfert(),
        ...(data && data.length > 0 ? data : entreeRecords),
      ]);
    });
    fetchDirections()
      .then((refs) => {
        if (!cancelled) setDirectionsRef(refs || []);
      })
      .catch(() => {
        /* référentiel indisponible : rapprochement sur les libellés bruts */
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clic sur une notification de transfert : ouvre DIRECTEMENT la fiche du
  // transfert visé (documentId serveur ou référence), une fois la liste
  // chargée. Les filtres sont remis à zéro pour que la fiche soit visible.
  useEffect(() => {
    if (!cible) return;
    const trouve = records.find(
      (t) =>
        (!!cible.documentId && String(t.id) === String(cible.documentId)) ||
        (!!cible.reference && t.reference === cible.reference)
    );
    if (!trouve) return;
    setShowNewForm(false);
    setSearchTerm("");
    setStatusFilter("Tous");
    setDirectionFilter("Toutes");
    setDateDebut("");
    setDateFin("");
    setSens("tous");
    setPage(1);
    setSelected(trouve);
    setModalOpen(true);
    onCibleOuverte?.();
  }, [cible, records, onCibleOuverte]);

  const stock = useMemo(
    () => calculerStock(entrees, records),
    [entrees, records]
  );

  const isDemandeur = user?.role === "demandeur";

  // Périmètre (page Demandeur uniquement) : le demandeur ne voit QUE les
  // transferts concernant SA direction (origine OU destination), jamais
  // l'ensemble des transferts de toutes les directions. Les autres profils
  // (dépositaire, logistique, administration) gardent la vue complète.
  const scopedRecords = useMemo(() => {
    if (!isDemandeur) return records;
    return transfertsDeDirection(records, user?.department || "", directionsRef);
  }, [records, isDemandeur, user?.department, directionsRef]);

  const directions = useMemo(
    () =>
      ["Toutes", ...Array.from(new Set(scopedRecords.flatMap((a) => [a.direction, directionDestinataireDe(a)])))],
    [scopedRecords]
  );

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return scopedRecords.filter((a) => {
      const matchesSearch =
        !term ||
        a.reference.toLowerCase().includes(term) ||
        a.materiel.toLowerCase().includes(term) ||
        (a.direction || "").toLowerCase().includes(term) ||
        a.serviceSource.toLowerCase().includes(term) ||
        directionDestinataireDe(a).toLowerCase().includes(term) ||
        (a.motif || "").toLowerCase().includes(term) ||
        (a.materielReference || "").toLowerCase().includes(term);
      const matchesStatus =
        statusFilter === "Tous" ||
        getStatutTransfertAffiche(a) === statusFilter;
      const matchesDirection =
        directionFilter === "Toutes" ||
        a.direction === directionFilter ||
        directionDestinataireDe(a) === directionFilter;
      const matchesDebut = !dateDebut || a.date >= dateDebut;
      const matchesFin = !dateFin || a.date <= dateFin;
      return (
        matchesSearch && matchesStatus && matchesDirection && matchesDebut && matchesFin
      );
    });
  }, [scopedRecords, searchTerm, statusFilter, directionFilter, dateDebut, dateFin]);

  // -------------------------------------------------------------------------
  // Découpage ARRIVÉE / SORTIE
  //
  // Un transfert porte DEUX directions (colonnes serveur `direction` = origine
  // et `direction_destinataire` = destination). Pour la direction de
  // l'utilisateur, un transfert est donc soit une ARRIVÉE (sa direction est la
  // destinataire), soit une SORTIE (sa direction est l'origine). Les colonnes
  // sont déjà remontées par l'API et le périmètre demandeur est filtré côté
  // serveur (origine OU destination) : le découpage est un simple affichage,
  // aucune ligne n'est perdue (sortie = le reste des transferts filtrés).
  // -------------------------------------------------------------------------
  const libellesDirection = useMemo(
    () =>
      isDemandeur
        ? libellesDirectionUtilisateur(user?.department || "", directionsRef)
        : [],
    [isDemandeur, user?.department, directionsRef]
  );
  const decoupageDirection = libellesDirection.length > 0;

  const transfertsArrivee = useMemo(
    () =>
      decoupageDirection
        ? filtered.filter((t) =>
            libelleDeDirection(directionDestinataireDe(t), libellesDirection)
          )
        : [],
    [filtered, decoupageDirection, libellesDirection]
  );

  const transfertsSortie = useMemo(
    () =>
      decoupageDirection
        ? filtered.filter(
            (t) =>
              !libelleDeDirection(directionDestinataireDe(t), libellesDirection) &&
              libelleDeDirection(t.direction, libellesDirection)
          )
        : [],
    [filtered, decoupageDirection, libellesDirection]
  );

  // Liste du tableau unique, filtrée par sens (Tous / Arrivée / Sortie).
  const lignesSens = useMemo(() => {
    if (!decoupageDirection) return filtered;
    if (sens === "arrivee") return transfertsArrivee;
    if (sens === "sortie") return transfertsSortie;
    return filtered;
  }, [decoupageDirection, sens, filtered, transfertsArrivee, transfertsSortie]);

  const stats = getStatistiquesTransferts(scopedRecords);
  const totalPages = Math.max(1, Math.ceil(lignesSens.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const visibleRows = lignesSens.slice(startIndex, startIndex + PAGE_SIZE);

  // ------------------------------------------------- formulaire dédié
  if (showNewForm) {
    return (
      <NewTransfertPage
        user={user}
        entrees={entrees}
        onClose={() => setShowNewForm(false)}
        onCreated={(ref, record) => {
          setShowNewForm(false);
          recharger();
          // Ouverture immédiate de la fiche : le créateur (responsable du
          // transfert) pose tout de suite sa validation 1/3.
          setSelected(record);
          setModalOpen(true);
          setFlash(
            `✓ Transfert ${ref} créé (0/3) — en attente des validations.`
          );
          window.setTimeout(() => setFlash(""), 6000);
        }}
      />
    );
  }

  const resetFilters = () => {
    setSearchTerm("");
    setStatusFilter("Tous");
    setDirectionFilter("Toutes");
    setDateDebut("");
    setDateFin("");
    setPage(1);
  };

  const statCards = [
    {
      label: "Total des transferts",
      value: stats.total,
      icon: Package,
      iconClass:
        "bg-blue-100 text-blue-600 rounded-lg dark:bg-blue-900/30 dark:text-blue-400",
    },
    {
      label: `Transferts du mois (${stats.moisLabel})`,
      value: stats.duMois,
      icon: CalendarDays,
      iconClass:
        "bg-purple-100 text-purple-600 rounded-lg dark:bg-purple-900/30 dark:text-purple-400",
    },
    {
      label: "Transferts en attente",
      value: stats.enAttente,
      icon: Clock,
      iconClass:
        "bg-orange-100 text-orange-600 rounded-lg dark:bg-orange-900/30 dark:text-orange-400",
    },
    {
      label: "Transferts validés",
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
            Transferts
          </h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            Gestion des transferts de matériels entre services
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canCreate && (
            <button
              onClick={() => setShowNewForm(true)}
              data-guide="transfert-creer"
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
            >
              <Plus className="h-4 w-4" />
              Nouveau transfert
            </button>
          )}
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
        </div>
      </div>

      {/* Rappel métier */}
      <Message variant="info" size="sm" icon={BadgeCheck}>
        Transfert = déplacement d'un matériel vers une AUTRE Direction : pas
        de sortie, pas de nouvelle entrée, seulement la mise à jour du stock et
        la traçabilité. Validation obligatoire en 3 étapes (0/3 → 3/3) ; un
        transfert validé n'est plus modifiable.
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
              placeholder="Rechercher par référence, matériel, service, direction, référence de matériels…"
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
                {STATUTS_AFFICHAGE.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-muted-foreground mb-1">
                Direction d'origine
              </label>
              <select
                value={directionFilter}
                onChange={(e) => {
                  setDirectionFilter(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 border border-border rounded-lg bg-background text-sm focus:ring-2 focus:ring-ring"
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

      {/* Tableau unique + filtre de sens Tous / Arrivée / Sortie */}
      <div className="cm-panel cm-panel-solid rounded-lg">
        <div className="p-4 sm:p-6 border-b border-border space-y-3">
          <div>
            <h3 className="text-lg text-card-foreground">
              {decoupageDirection
                ? `Transferts (${lignesSens.length})`
                : `Tableau des transferts (${filtered.length})`}
            </h3>
            <p className="text-sm text-muted-foreground mt-1">
              {decoupageDirection
                ? "Filtrez par type : tous, transferts entrants dans votre direction ou sortants."
                : "Direction d'origine → Service origine → Transfert → Direction destinataire → Stock → Traçabilité"}
            </p>
          </div>

          {decoupageDirection && (
            <div className="flex flex-wrap items-center gap-2">
              {([
                { key: "tous", label: `Tous (${filtered.length})` },
                { key: "arrivee", label: `Transferts entrants (${transfertsArrivee.length})` },
                { key: "sortie", label: `Transferts sortants (${transfertsSortie.length})` },
              ] as const).map((b) => (
                <button
                  key={b.key}
                  type="button"
                  onClick={() => {
                    setSens(b.key);
                    setPage(1);
                  }}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm border transition-colors ${
                    sens === b.key
                      ? "bg-primary text-primary-foreground border-primary"
                      : "border-border text-muted-foreground hover:bg-muted"
                  }`}
                >
                  {b.key === "arrivee" && <ArrowDownLeft className="h-4 w-4" />}
                  {b.key === "sortie" && <ArrowUpRight className="h-4 w-4" />}
                  {b.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="p-4 sm:p-6">
          <TableauTransferts
            rows={visibleRows}
            vide={
              decoupageDirection
                ? sens === "arrivee"
                  ? "Aucun transfert n'arrive dans votre direction."
                  : sens === "sortie"
                  ? "Aucun transfert ne part de votre direction."
                  : filtered.length === 0
                  ? "Aucun transfert ne correspond aux critères."
                  : "Aucun transfert."
                : records.length === 0
                ? "Aucun transfert — créez le premier avec « + Nouveau transfert »."
                : "Aucun transfert ne correspond aux critères."
            }
            libellesDirection={decoupageDirection ? libellesDirection : []}
            onOuvrir={(t) => {
              setSelected(t);
              setModalOpen(true);
            }}
          />

          {/* Pagination */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 mt-4">
            <div className="text-xs text-muted-foreground">
              {lignesSens.length === 0
                ? "0 résultat"
                : `${startIndex + 1}-${Math.min(
                    startIndex + PAGE_SIZE,
                    lignesSens.length
                  )} sur ${lignesSens.length} transferts`}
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
        </div>
      </div>

      {/* Modal détail */}
      <TransfertDetailModal
        open={modalOpen}
        transfert={selected}
        stock={stock}
        user={user}
        onChanged={() => {
          recharger();
          setSelected((prev) =>
            prev
              ? listerTransferts().find((a) => a.reference === prev.reference) ||
                prev
              : prev
          );
        }}
        onClose={() => setModalOpen(false)}
      />

      {/* Message flash */}
      {flash && (
        <Message
          variant="success"
          className="fixed bottom-6 right-6 z-50 shadow-lg"
          role="status"
        >
          {flash}
        </Message>
      )}
    </div>
  );
}

/**
 * Le tableau des transferts (colonnes + pastilles), commun à tous les rôles.
 * La colonne « Type » distingue arrivée / sortie quand la direction de
 * l'utilisateur est connue (demandeur).
 */
function TableauTransferts({
  rows,
  vide,
  onOuvrir,
  libellesDirection = [],
}: {
  rows: TransfertRecord[];
  vide: string;
  onOuvrir: (t: TransfertRecord) => void;
  libellesDirection?: string[];
}) {
  // La colonne « Type » n'a de sens que si la direction de l'utilisateur est
  // connue (demandeur) : les autres rôles voient toutes les directions.
  const avecType = libellesDirection.length > 0;

  const typeDe = (t: TransfertRecord): "Arrivée" | "Sortie" | null => {
    if (!avecType) return null;
    if (libelleDeDirection(directionDestinataireDe(t), libellesDirection))
      return "Arrivée";
    if (libelleDeDirection(t.direction, libellesDirection)) return "Sortie";
    return null;
  };

  return (
    <div className="overflow-x-auto">
      <table className={`w-full ${avecType ? "min-w-[1080px]" : "min-w-[980px]"}`}>
        <thead>
          <tr className="border-b border-border">
            <th className="text-left py-3 px-3 text-sm text-muted-foreground">Nomenclature</th>
            <th className="text-left py-3 px-3 text-sm text-muted-foreground">Numéro</th>
            {avecType && (
              <th className="text-left py-3 px-3 text-sm text-muted-foreground">Type</th>
            )}
            <th className="text-left py-3 px-3 text-sm text-muted-foreground">Direction d'origine</th>
            <th className="text-left py-3 px-3 text-sm text-muted-foreground">Service d'origine</th>
            <th className="text-left py-3 px-3 text-sm text-muted-foreground">Direction destinataire</th>
            <th className="text-left py-3 px-3 text-sm text-muted-foreground">Matériel</th>
            <th className="text-left py-3 px-3 text-sm text-muted-foreground">Quantité</th>
            <th className="text-left py-3 px-3 text-sm text-muted-foreground">Date</th>
            <th className="text-left py-3 px-3 text-sm text-muted-foreground">Statut</th>
            <th className="text-left py-3 px-3 text-sm text-muted-foreground">Validation</th>
            <th className="text-left py-3 px-3 text-sm text-muted-foreground">Actions</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td
                colSpan={avecType ? 12 : 11}
                className="py-10 text-center text-sm text-muted-foreground"
              >
                {vide}
              </td>
            </tr>
          ) : (
            rows.map((a) => {
              const count = getValidationCount(a);
              const attendues = validationsAttendues(a);
              const statut = getStatutTransfertAffiche(a);
              const type = typeDe(a);
              return (
                <tr
                  key={a.reference}
                  className="border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors"
                >
                  <td className="py-3 px-3 text-sm font-mono text-card-foreground">
                    {a.materielReference || "—"}
                  </td>
                  <td className="py-3 px-3 text-sm font-mono text-card-foreground">
                    {a.reference}
                  </td>
                  {avecType && (
                  <td className="py-3 px-3 text-sm">
                    {type ? (
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ${
                          type === "Arrivée"
                            ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400"
                            : "bg-sky-100 text-sky-800 dark:bg-sky-900/30 dark:text-sky-400"
                        }`}
                      >
                        {type === "Arrivée" ? (
                          <ArrowDownLeft className="h-3.5 w-3.5" />
                        ) : (
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        )}
                        {type}
                      </span>
                    ) : (
                      <span className="text-muted-foreground">—</span>
                    )}
                  </td>
                  )}
                  <td className="py-3 px-3 text-sm text-card-foreground">
                    {a.direction}
                  </td>
                  <td className="py-3 px-3 text-sm text-card-foreground max-w-[150px] truncate">
                    {a.serviceSource}
                  </td>
                  <td className="py-3 px-3 text-sm text-card-foreground max-w-[150px] truncate">
                    {(a.directionDestinataire || "").trim() || "—"}
                  </td>
                  <td className="py-3 px-3 text-sm text-card-foreground max-w-[200px] truncate">
                    {a.materiel}
                  </td>
                  <td className="py-3 px-3 text-sm text-card-foreground">
                    {a.quantite}
                  </td>
                  <td className="py-3 px-3 text-sm text-card-foreground whitespace-nowrap">
                    {new Date(`${a.date}T00:00:00`).toLocaleDateString("fr-FR")}
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${statutTransfertBadge(
                        statut
                      )}`}
                    >
                      {statut}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      title={`${count}/${attendues} validations`}
                      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-mono ${
                        count >= attendues
                          ? "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400"
                          : count >= 1
                          ? "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400"
                          : "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400"
                      }`}
                    >
                      {count}/{attendues}
                    </span>
                  </td>
                  <td className="py-3 px-3">
                    <div className="flex items-center gap-1">
                      <button
                        title="Voir"
                        onClick={() => onOuvrir(a)}
                        className="p-1.5 rounded text-primary hover:bg-primary/10 transition-colors"
                      >
                        <Eye className="h-4 w-4" />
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
  );
}
