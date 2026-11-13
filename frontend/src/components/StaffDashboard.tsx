import { useMemo, useState } from "react";
import {
  TrendingUp,
  TrendingDown,
  Clock,
  CheckCircle,
  AlertCircle,
  Package,
  ArrowDown,
  ArrowUp,
  Calendar,
  Plus,
  Activity,
  BookOpen,
  Euro,
  FileText,
  Hash,
  Building,
} from "lucide-react";
import { User } from "../App";
import { MaterialEntryModal } from "./MaterialEntryModal";
import { MaterialExitModal } from "./MaterialExitModal";
import { QuickActionCard } from "./QuickActionCard";
import { useDashboardLive } from "../lib/useDashboardLive";
import { creerRegistreComptable, type JournalLigne } from "../lib/journal-registre";
import type { EntreeRecord, SortieRecord } from "../lib/movements";

interface StaffDashboardProps {
  user: User;
  /** Ouvre l'onglet « Journal Comptable » de l'espace Personnel. */
  onOuvrirJournal?: () => void;
}

interface JournalMovement {
  /** Identifiant de l'écriture source (entrée ou sortie) en base. */
  id: string;
  type: "entry" | "exit";
  numeroOrdre: string;
  pieceJustificative: string;
  designation: string;
  espece: string;
  quantity: number;
  valeurUnitaire: number;
  valeurTotale: number;
  /** Date de validation de l'écriture (AAAA-MM-JJ). */
  date: string;
  status: "completed" | "pending" | "approved";
  batchReference: string;
  origine?: string;
  destination?: string;
}

// ---------------------------------------------------------------------------
// Journal de comptabilité matière — DONNÉES RÉELLES
//
// Chaque ligne provient d'une écriture lue en base (GET /api/entrees et
// /api/sorties) puis projetée par `creerRegistreComptable`, exactement comme
// l'écran « Journal Comptable ». Aucune donnée de démonstration.
// ---------------------------------------------------------------------------

/** Date lisible d'une écriture (AAAA-MM-JJ en base). */
function dateCourte(dateIso: string): string {
  const date = new Date(dateIso);
  if (Number.isNaN(date.getTime())) return dateIso || "—";
  return date.toLocaleDateString("fr-FR");
}

/** Vrai si la date ISO tombe dans la période choisie (jour / semaine / mois). */
function dansPeriode(dateIso: string, periode: string): boolean {
  const date = new Date(dateIso);
  if (Number.isNaN(date.getTime())) return false;
  const maintenant = new Date();
  if (periode === "week") {
    const limite = new Date(maintenant);
    limite.setDate(limite.getDate() - 7);
    return date >= limite;
  }
  if (periode === "month") {
    return (
      date.getMonth() === maintenant.getMonth() &&
      date.getFullYear() === maintenant.getFullYear()
    );
  }
  return date.toDateString() === maintenant.toDateString();
}

/** Projette une écriture du registre sur la ligne du tableau de bord. */
function versMouvement(ligne: JournalLigne): JournalMovement {
  return {
    id: ligne.id,
    type: ligne.sens === "Entrée" ? "entry" : "exit",
    numeroOrdre: ligne.numeroOrdre,
    pieceJustificative: ligne.pieceJustificative ?? "—",
    designation: ligne.designation,
    espece: ligne.espece,
    quantity: ligne.quantite,
    valeurUnitaire: ligne.prixUnitaire,
    valeurTotale: ligne.montant,
    date: ligne.dateValidation,
    status: "completed",
    batchReference: ligne.reference,
  };
}

/** Une entrée non encore comptabilisée, telle qu'elle apparaît au journal. */
function versMouvementEnCours(entree: EntreeRecord): JournalMovement {
  const premiereLigne = entree.lignes?.[0];
  const piece =
    entree.documents?.find((d) => d.nom && d.nom !== "—")?.nom ??
    premiereLigne?.pieceJustificative ??
    "—";
  return {
    id: `en-cours-${entree.id}`,
    type: "entry",
    numeroOrdre: entree.reference,
    pieceJustificative: piece || "—",
    designation:
      premiereLigne?.designation || entree.materiel || "—",
    espece: premiereLigne?.espece || entree.categorie || "—",
    quantity: entree.quantite,
    valeurUnitaire: premiereLigne?.prixUnitaire ?? 0,
    valeurTotale: entree.total ?? 0,
    date: entree.dateEntree,
    status: "pending",
    batchReference: entree.reference,
  };
}

/** Écritures réelles (comptabilisées) + entrées encore en validation,
 *  de la plus récente à la plus ancienne. */
export function ecrituresJournal(
  entrees: EntreeRecord[],
  sorties: SortieRecord[]
): JournalMovement[] {
  const comptabilisees = creerRegistreComptable(entrees, sorties).map(
    versMouvement
  );
  const enValidation = entrees.filter(entreeEnValidation).map(versMouvementEnCours);
  return [...comptabilisees, ...enValidation].sort((a, b) =>
    a.date < b.date ? 1 : a.date > b.date ? -1 : 0
  );
}

/** Une entrée reste à valider tant que les 3 signatures ne sont pas posées
 *  (même règle que le registre : elle n'est pas encore comptabilisée). */
function entreeEnValidation(entree: EntreeRecord): boolean {
  if (entree.statut === "Rejetée") return false;
  return !(
    entree.signatures?.depositaire &&
    entree.signatures?.chefService1 &&
    entree.signatures?.chefService2
  );
}

export function StaffDashboard({ user, onOuvrirJournal }: StaffDashboardProps) {
  const [selectedPeriod, setSelectedPeriod] = useState("today");
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [exitModalOpen, setExitModalOpen] = useState(false);

  // Journal RÉEL : entrées et sorties lues sur le backend (même source que
  // l'écran « Journal Comptable »). Aucune donnée de démonstration.
  const dash = useDashboardLive(true);
  const { entrees, sorties, isLoading: chargementJournal, messageErreur } = dash;

  const mouvements = useMemo(
    () => ecrituresJournal(entrees, sorties),
    [entrees, sorties]
  );

  // Lignes de la période choisie (aujourd'hui / 7 derniers jours / mois courant)
  const mouvementsPeriode = mouvements.filter((m) =>
    dansPeriode(m.date, selectedPeriod)
  );

  // Écritures de la période encore dépourvues d'une des 3 signatures
  const pendingCount = mouvementsPeriode.filter(
    (m) => m.status === "pending"
  ).length;

  const entriesCount = mouvementsPeriode.filter(
    (m) => m.type === "entry"
  ).length;
  const exitsCount = mouvementsPeriode.filter((m) => m.type === "exit").length;

  // Valeurs réelles de la période
  const totalValueEntries = mouvementsPeriode
    .filter((m) => m.type === "entry")
    .reduce((sum, m) => sum + m.valeurTotale, 0);
  const totalValueExits = mouvementsPeriode
    .filter((m) => m.type === "exit")
    .reduce((sum, m) => sum + m.valeurTotale, 0);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "completed":
        return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
      case "pending":
        return "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400";
      case "approved":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400";
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400";
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "completed":
        return "Enregistré";
      case "pending":
        return "En attente";
      case "approved":
        return "Approuvé";
      default:
        return status;
    }
  };

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
      {/* Welcome Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl tracking-tight mb-2 text-foreground">
            Bonjour, {user.name.split(" ")[0]} 👋
          </h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            Journal de comptabilité matière - {user.department}
          </p>
          {chargementJournal && (
            <p className="text-xs text-muted-foreground mt-1">
              Synchronisation du journal…
            </p>
          )}
          <div className="flex items-center gap-2 mt-2 text-xs text-muted-foreground">
            <BookOpen className="h-3 w-3" />
            <span>
              Traçabilité complète • Pièces justificatives • Valorisation
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2 px-3 py-2 bg-muted/30 rounded-lg">
          <Calendar className="h-4 w-4 text-muted-foreground" />
          <span className="text-sm text-muted-foreground">
            {new Date().toLocaleDateString("fr-FR", {
              weekday: "long",
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </span>
        </div>
      </div>

      {messageErreur && (
        <p
          role="alert"
          className="rounded-lg border border-border bg-muted/30 px-3 py-2 text-sm text-muted-foreground"
        >
          {messageErreur}
        </p>
      )}

      {/* Quick Stats */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        <div className="cm-panel cm-panel-solid cm-panel-hover rounded-lg p-3 sm:p-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="h-8 w-8 sm:h-10 sm:w-10 bg-green-100 text-green-600 rounded-lg dark:bg-green-900/30 dark:text-green-400 flex items-center justify-center">
              <ArrowDown className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div>
              <div className="text-xs sm:text-sm text-muted-foreground">
                Entrées Journal
              </div>
              <div className="text-lg sm:text-xl text-card-foreground">
                {entriesCount}
              </div>
              {totalValueEntries > 0 && (
                <div className="text-xs text-green-600">
                  {totalValueEntries.toLocaleString()}Ar
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="cm-panel cm-panel-solid cm-panel-hover rounded-lg p-3 sm:p-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="h-8 w-8 sm:h-10 sm:w-10 bg-blue-100 text-blue-600 rounded-lg dark:bg-blue-900/30 dark:text-blue-400 flex items-center justify-center">
              <ArrowUp className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div>
              <div className="text-xs sm:text-sm text-muted-foreground">
                Sorties Journal
              </div>
              <div className="text-lg sm:text-xl text-card-foreground">
                {exitsCount}
              </div>
              {totalValueExits > 0 && (
                <div className="text-xs text-blue-600">
                  {totalValueExits.toLocaleString()}Ar
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="cm-panel cm-panel-solid cm-panel-hover rounded-lg p-3 sm:p-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="h-8 w-8 sm:h-10 sm:w-10 bg-orange-100 text-orange-600 rounded-lg dark:bg-orange-900/30 dark:text-orange-400 flex items-center justify-center">
              <Clock className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div>
              <div className="text-xs sm:text-sm text-muted-foreground">
                En Validation
              </div>
              <div className="text-lg sm:text-xl text-card-foreground">
                {pendingCount}
              </div>
            </div>
          </div>
        </div>

        <div className="cm-panel cm-panel-solid cm-panel-hover rounded-lg p-3 sm:p-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="h-8 w-8 sm:h-10 sm:w-10 bg-purple-100 text-purple-600 rounded-lg dark:bg-purple-900/30 dark:text-purple-400 flex items-center justify-center">
              <Euro className="h-4 w-4 sm:h-5 sm:w-5" />
            </div>
            <div>
              <div className="text-xs sm:text-sm text-muted-foreground">
                Valeur Jour
              </div>
              <div className="text-lg sm:text-xl text-card-foreground">
                {(totalValueEntries + totalValueExits).toLocaleString()}Ar
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Activity className="h-5 w-5 text-primary" />
          <h2 className="text-lg text-foreground">Actions Rapides</h2>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          <QuickActionCard
            icon={ArrowDown}
            title="Entrée de Matériel"
            description="Enregistrer l'arrivée de nouveaux équipements avec pièces justificatives et valorisation"
            buttonText="Nouvelle entrée journal"
            onClick={() => setEntryModalOpen(true)}
            color="green"
          />

          <QuickActionCard
            icon={ArrowUp}
            title="Sortie de Matériel"
            description="Enregistrer les sorties d'équipements avec traçabilité complète et destinataires"
            buttonText="Nouvelle sortie journal"
            onClick={() => setExitModalOpen(true)}
            color="blue"
          />

          <QuickActionCard
            icon={BookOpen}
            title="Consulter Journal"
            description="Accéder au journal comptable complet avec historique et recherche avancée"
            buttonText="Ouvrir le journal"
            onClick={() => onOuvrirJournal?.()}

            color="purple"
            className="md:col-span-2 lg:col-span-1"
          />
        </div>
      </div>

      {/* Recent Journal Activity */}
      <div className="cm-panel cm-panel-solid rounded-lg">
        <div className="p-4 sm:p-6 border-b border-border">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-primary" />
              <h3 className="text-lg text-card-foreground">
                Mouvements Journal Récents
              </h3>
            </div>
            <select
              value={selectedPeriod}
              onChange={(e) => setSelectedPeriod(e.target.value)}
              className="px-3 py-2 border border-border rounded-lg bg-background text-sm focus:ring-2 focus:ring-ring"
            >
              <option value="today">Aujourd'hui</option>
              <option value="week">Cette semaine</option>
              <option value="month">Ce mois</option>
            </select>
          </div>
        </div>

        {/* Mobile Card View */}
        <div className="block lg:hidden p-4 space-y-3">
          {mouvementsPeriode.slice(0, 5).map((movement) => (
            <div
              key={movement.id}
              className="border border-border rounded-lg p-3 space-y-2 hover:bg-muted/20 transition-colors"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {movement.type === "entry" ? (
                    <ArrowDown className="h-4 w-4 text-green-600 dark:text-green-400" />
                  ) : (
                    <ArrowUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                  )}
                  <span className="text-sm text-card-foreground">
                    {movement.type === "entry" ? "Entrée" : "Sortie"}
                  </span>
                </div>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs ${getStatusColor(
                    movement.status
                  )}`}
                >
                  {getStatusText(movement.status)}
                </span>
              </div>

              <div className="space-y-1">
                <div className="text-sm text-card-foreground font-medium">
                  {movement.designation}
                </div>
                <div className="text-xs text-muted-foreground font-mono">
                  {movement.numeroOrdre}
                </div>
                <div className="text-xs text-muted-foreground">
                  P.J.: {movement.pieceJustificative}
                </div>
              </div>

              <div className="flex justify-between items-center text-xs">
                <div className="text-muted-foreground">
                  <span>Qté: {movement.quantity}</span>
                  <span className="ml-2">• {movement.espece}</span>
                </div>
                <div className="text-primary font-semibold">
                  {movement.valeurTotale.toLocaleString()}Ar
                </div>
              </div>

              <div className="text-xs text-muted-foreground">
                {dateCourte(movement.date)} • Réf:{" "}
                {movement.batchReference}
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Table View */}
        <div className="hidden lg:block p-6">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Type
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    N° Ordre
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Référence
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Désignation
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    P.J.
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Espèce
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Qté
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
                </tr>
              </thead>
              <tbody>
                {mouvementsPeriode.slice(0, 5).map((movement) => (
                  <tr
                    key={movement.id}
                    className="border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2">
                        {movement.type === "entry" ? (
                          <ArrowDown className="h-4 w-4 text-green-600 dark:text-green-400" />
                        ) : (
                          <ArrowUp className="h-4 w-4 text-blue-600 dark:text-blue-400" />
                        )}
                        <span className="text-sm text-card-foreground">
                          {movement.type === "entry" ? "Entrée" : "Sortie"}
                        </span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-card-foreground font-mono">
                      {movement.numeroOrdre}
                    </td>
                    <td className="py-3 px-4 text-sm text-muted-foreground font-mono">
                      {movement.batchReference}
                    </td>
                    <td className="py-3 px-4 text-sm text-card-foreground max-w-[200px] truncate">
                      {movement.designation}
                    </td>
                    <td className="py-3 px-4 text-sm text-muted-foreground font-mono">
                      {movement.pieceJustificative}
                    </td>
                    <td className="py-3 px-4 text-sm text-muted-foreground">
                      {movement.espece}
                    </td>
                    <td className="py-3 px-4 text-sm text-card-foreground">
                      {movement.quantity}
                    </td>
                    <td className="py-3 px-4 text-sm text-primary font-semibold">
                      {movement.valeurTotale.toLocaleString()}Ar
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${getStatusColor(
                          movement.status
                        )}`}
                      >
                        {getStatusText(movement.status)}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-muted-foreground">
                      {dateCourte(movement.date)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {mouvementsPeriode.length === 0 && (
          <div className="p-8 text-center">
            <BookOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h4 className="text-sm text-muted-foreground mb-2">
              Aucun mouvement sur la période sélectionnée
            </h4>
            <p className="text-xs text-muted-foreground">
              Les écritures apparaissent dès qu'elles sont enregistrées en base
            </p>
          </div>
        )}
      </div>

      {/* Modals */}
      <MaterialEntryModal
        user={user}
        isOpen={entryModalOpen}
        onClose={() => setEntryModalOpen(false)}
      />
      <MaterialExitModal
        user={user}
        isOpen={exitModalOpen}
        onClose={() => setExitModalOpen(false)}
      />
    </div>
  );
}
