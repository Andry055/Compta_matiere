import { useEffect, useState } from "react"
import { createPortal } from "react-dom"
import {
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Search,
  Download,
  FileDown,
  FileSpreadsheet,
  Loader2,
  X,
} from "lucide-react"
import axios from "axios"
import {
  fetchAllSortiesOrThrow,
  fetchMouvements,
  type MouvementRecord,
} from "../lib/api"
import { grouperMouvements } from "../lib/movements"
import {
  genererExcelBonSortie,
  genererPdfBonSortie,
  modeleBonSortie,
} from "../lib/bonSortieDocument"
import { Message } from "./ui/message"

function messageErreurMouvements(error: unknown): string {
  if (error instanceof Error && error.name === "ErreurSessionAbsente") {
    return "Aucune session serveur n'est active. Reconnectez-vous pour charger les mouvements depuis la base."
  }
  if (axios.isAxiosError(error)) {
    const status = error.response?.status
    if (status === 401) {
      return "Votre session a expiré. Reconnectez-vous pour consulter les mouvements."
    }
    if (status === 403) {
      return "Votre compte logistique n'a pas accès à la lecture des mouvements. Vérifiez les permissions du rôle dans Strapi."
    }
    if (status) {
      return `Le serveur a refusé la lecture des mouvements (HTTP ${status}).`
    }
    return "Le serveur de données est injoignable. Vérifiez qu'il est démarré puis réessayez."
  }
  return error instanceof Error
    ? `Impossible de lire les mouvements : ${error.message}`
    : "Une erreur inconnue empêche la lecture des mouvements."
}

export function Movements() {
  const [searchTerm, setSearchTerm] = useState("")
  const [typeFilter, setTypeFilter] = useState("Tous")
  const [statusFilter, setStatusFilter] = useState("Tous")
  const [dateFilter, setDateFilter] = useState("")
  const [showDetails, setShowDetails] = useState<string | null>(null)
  const [page, setPage] = useState(1)

  // Données RÉELLES : traces lues en base (GET /api/mouvements). Aucune liste
  // de démonstration n'est affichée — une panne du backend est signalée, pas
  // masquée par des mouvements fictifs.
  const [movements, setMovements] = useState<MouvementRecord[]>([])
  const [chargement, setChargement] = useState(true)
  const [erreur, setErreur] = useState<unknown>(null)
  const [tentative, setTentative] = useState(0)
  // Génération du bon de sortie depuis la fiche « Détails » (PDF / Excel).
  const [busyDoc, setBusyDoc] = useState<"" | "pdf" | "excel">("")
  const [erreurDoc, setErreurDoc] = useState("")

  useEffect(() => {
    let annule = false
    const charger = async () => {
      setChargement(true)
      setErreur(null)
      try {
        const data = await fetchMouvements()
        if (!annule) setMovements(data)
      } catch (error) {
        if (!annule) {
          setMovements([])
          setErreur(error)
        }
      } finally {
        if (!annule) setChargement(false)
      }
    }
    const rechargerAuRetour = () => void charger()
    void charger()
    window.addEventListener("focus", rechargerAuRetour)
    return () => {
      annule = true
      window.removeEventListener("focus", rechargerAuRetour)
    }
  }, [tentative])

  // Une ligne par PIÈCE (sortie ou entrée), pas par trace : une demande de
  // quantité 1 produit un ordre → une seule ligne ici. Les traces détaillées
  // (« Sortie créée », signatures, validation, remise…) restent dans
  // « Détails ».
  const groupes = grouperMouvements(movements)

  const terme = searchTerm.trim().toLowerCase()
  const filteredGroupes = groupes.filter((groupe) => {
    // Recherche sur la pièce ET sur toutes ses traces (agent, action,
    // matériel) : une recherche par signataire retrouve la pièce concernée.
    const recherche = [
      groupe.reference,
      groupe.equipement,
      groupe.direction,
      groupe.action,
      ...groupe.traces.flatMap((trace) => [
        trace.agent,
        trace.equipement,
        trace.action,
        trace.reference,
      ]),
    ]
      .join(" ")
      .toLowerCase()
    const matchesSearch = !terme || recherche.includes(terme)
    const matchesType = typeFilter === "Tous" || groupe.type === typeFilter
    const matchesStatus =
      statusFilter === "Tous" || groupe.statut === statusFilter
    const matchesDate =
      !dateFilter || groupe.traces.some((trace) => trace.date === dateFilter)
    return matchesSearch && matchesType && matchesStatus && matchesDate
  })

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'Validé':
      case 'Sortie effectuée':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
      case 'En attente':
      case 'En préparation':
        return 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400'
      case 'Vérifiée':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
      case 'Annulé':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400'
      default:
        return 'bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400'
    }
  }

  const getTypeIcon = (type: string) => {
    return type === 'Arrivée matériel' ? ArrowUp : ArrowDown
  }

  const getTypeColor = (type: string) => {
    return type === 'Arrivée matériel'
      ? 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400'
      : 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400'
  }

  // Statistiques par PIÈCE (et non par trace) : une entrée ou une sortie
  // produit plusieurs traces (création, signatures, remise).
  const totalEntries = groupes.filter(g => g.type === 'Arrivée matériel').length
  const totalExits = groupes.filter(g => g.type === 'Sortie').length
  // « En cours » = tout ce qui n'est ni validé/sorti, ni annulé.
  const pendingCount = groupes.filter(
    g => g.statut !== 'Validé' && g.statut !== 'Sortie effectuée' && g.statut !== 'Annulé'
  ).length

  const PAGE_SIZE = 5
  const totalPages = Math.max(1, Math.ceil(filteredGroupes.length / PAGE_SIZE))
  const pageCourante = Math.min(page, totalPages)
  const visibleGroupes = filteredGroupes.slice(
    (pageCourante - 1) * PAGE_SIZE,
    pageCourante * PAGE_SIZE
  )

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl tracking-tight mb-2 text-foreground">
            Gestion des Mouvements
          </h1>
          <p className="text-muted-foreground">
            Suivi des entrées et sorties d'équipements — traces enregistrées en
            base
          </p>
        </div>
        <button className="inline-flex items-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors">
          <Download className="h-4 w-4" />
          Exporter
        </button>
      </div>

      {erreur && (
        <Message
          variant="danger"
          size="sm"
          action={
            <button
              type="button"
              onClick={() => setTentative((value) => value + 1)}
              className="text-sm font-medium underline underline-offset-2"
            >
              Réessayer
            </button>
          }
        >
          {messageErreurMouvements(erreur)} Aucune trace fictive n'est affichée.
        </Message>
      )}

      {/* Statistics Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <div className="cm-panel cm-panel-solid rounded-lg p-4">
          <div className="flex items-center gap-3">
            <ArrowUp className="h-8 w-8 p-2 bg-green-100 text-green-600 rounded-lg dark:bg-green-900/30 dark:text-green-400" />
            <div>
              <div className="text-sm text-muted-foreground">
                Total Arrivées matériel
              </div>
              <div className="text-xl text-card-foreground">{totalEntries}</div>
            </div>
          </div>
        </div>

        <div className="cm-panel cm-panel-solid rounded-lg p-4">
          <div className="flex items-center gap-3">
            <ArrowDown className="h-8 w-8 p-2 bg-blue-100 text-blue-600 rounded-lg dark:bg-blue-900/30 dark:text-blue-400" />
            <div>
              <div className="text-sm text-muted-foreground">Total Sorties</div>
              <div className="text-xl text-card-foreground">{totalExits}</div>
            </div>
          </div>
        </div>

        <div className="cm-panel cm-panel-solid rounded-lg p-4">
          <div className="flex items-center gap-3">
            <ArrowUpDown className="h-8 w-8 p-2 bg-purple-100 text-purple-600 rounded-lg dark:bg-purple-900/30 dark:text-purple-400" />
            <div>
              <div className="text-sm text-muted-foreground">
                Total Mouvements
              </div>
              <div className="text-xl text-card-foreground">
                {groupes.length}
              </div>
            </div>
          </div>
        </div>

        <div className="cm-panel cm-panel-solid rounded-lg p-4">
          <div className="flex items-center gap-3">
            <div className="h-8 w-8 p-2 bg-orange-100 text-orange-600 rounded-lg dark:bg-orange-900/30 dark:text-orange-400 flex items-center justify-center text-xs">
              !
            </div>
            <div>
              <div className="text-sm text-muted-foreground">En Attente</div>
              <div className="text-xl text-card-foreground">{pendingCount}</div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="cm-panel cm-panel-solid rounded-lg p-6">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Rechercher par équipement, numéro de série ou agent..."
              value={searchTerm}
              onChange={(e) => { setSearchTerm(e.target.value); setPage(1); }}
              className="w-full pl-10 pr-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring focus:border-transparent"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={typeFilter}
              onChange={(e) => { setTypeFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring"
            >
              <option value="Tous">Tous types</option>
              <option value="Arrivée matériel">Arrivée matériel</option>
              <option value="Sortie">Sorties</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring"
            >
              <option value="Tous">Tous statuts</option>
              <option value="Brouillon">Brouillon</option>
              <option value="En attente">En attente</option>
              <option value="En préparation">En préparation</option>
              <option value="Vérifiée">Vérifiée</option>
              <option value="Validé">Validé</option>
              <option value="Sortie effectuée">Sortie effectuée</option>
              <option value="Annulé">Annulé</option>
            </select>
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => { setDateFilter(e.target.value); setPage(1); }}
              className="px-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring"
            />
          </div>
        </div>
      </div>

      {/* Movements List */}
      <div className="cm-panel cm-panel-solid rounded-lg">
        <div className="p-6 border-b border-border">
          <h3 className="text-lg text-card-foreground">
            Liste des Mouvements ({filteredGroupes.length})
          </h3>
        </div>
        <div className="p-6">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Type
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Équipement
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Direction
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Agent
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Date/Heure
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Statut
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredGroupes.length === 0 && (
                  <tr>
                    <td
                      colSpan={7}
                      className="py-10 text-center text-sm text-muted-foreground"
                    >
                      {chargement
                        ? "Chargement des mouvements depuis le serveur..."
                        : erreur
                          ? messageErreurMouvements(erreur)
                          : movements.length === 0
                            ? "Aucun mouvement enregistré en base pour le moment."
                            : "Aucun mouvement ne correspond aux critères."}
                    </td>
                  </tr>
                )}
                {visibleGroupes.map((groupe) => {
                  const TypeIcon = getTypeIcon(groupe.type);
                  return (
                    <tr
                      key={groupe.cle}
                      className="border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <TypeIcon className="h-4 w-4" />
                          <span
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${getTypeColor(
                              groupe.type
                            )}`}
                          >
                            {groupe.type}
                          </span>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-sm text-card-foreground max-w-[200px] truncate">
                        {groupe.equipement}
                      </td>
                      <td className="py-3 px-4 text-sm text-card-foreground">
                        {groupe.direction || "—"}
                      </td>
                      <td className="py-3 px-4 text-sm text-card-foreground">
                        {groupe.agent}
                      </td>
                      <td className="py-3 px-4 text-sm text-card-foreground">
                        <div>
                          <div>{groupe.date}</div>
                          <div className="text-xs text-muted-foreground">
                            {groupe.heure}
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${getStatusColor(
                            groupe.statut
                          )}`}
                        >
                          {groupe.statut}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          onClick={() =>
                            setShowDetails(
                              showDetails === groupe.cle ? null : groupe.cle
                            )
                          }
                          className="text-xs text-primary hover:bg-primary/10 px-2 py-1 rounded transition-colors"
                        >
                          Détails
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {!chargement && !erreur && filteredGroupes.length > PAGE_SIZE && (
            <div className="flex items-center justify-center gap-2 mt-4 pt-4 border-t border-border">
              <button
                type="button"
                className="px-3 py-1.5 text-sm border border-border rounded-lg bg-background hover:bg-muted disabled:opacity-50"
                disabled={pageCourante <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Précédent
              </button>
              <span className="text-sm text-muted-foreground">
                Page {pageCourante} / {totalPages}
              </span>
              <button
                type="button"
                className="px-3 py-1.5 text-sm border border-border rounded-lg bg-background hover:bg-muted disabled:opacity-50"
                disabled={pageCourante >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Suivant
              </button>
            </div>
          )}

{/* Détail de la trace + de la PIÈCE liée (arrivée matériel ou sortie) */}
          {(() => {
            const groupe = groupes.find((g) => g.cle === showDetails)
            if (!groupe) return null
            // La fiche présente TOUTES les traces de la pièce : la liste n'en
            // affiche qu'une seule ligne. La pièce liée reste celle de l'ordre.
            const piece = groupe.traces.find((trace) => trace.piece)?.piece
            const estArrivee = groupe.type === "Arrivée matériel"
            // Bon de sortie : l'ordre complet est RELU DEPUIS LA BASE (lignes,
            // valorisation, signatures). Le détenteur/fonction prévus par la
            // DEMANDE liée sont repris quand l'ordre ne les porte pas encore
            // (le détenteur n'est définitivement saisi qu'à la remise).
            const chargerBonSortie = async () => {
              if (!piece?.documentId) throw new Error("Sortie introuvable.")
              const sorties = await fetchAllSortiesOrThrow()
              const trouvee = sorties.find(
                (s) =>
                  s.id === piece.documentId ||
                  s.reference === groupe.reference
              )
              if (!trouvee) throw new Error("Sortie introuvable.")
              return {
                ...trouvee,
                detenteurNom: trouvee.detenteurNom || piece.detenteur || "",
                detenteurFonction:
                  trouvee.detenteurFonction || piece.detenteurFonction || "",
              }
            }
            const genererBonPdf = async (action: "download" | "preview") => {
              setBusyDoc("pdf")
              setErreurDoc("")
              try {
                await genererPdfBonSortie(
                  modeleBonSortie(await chargerBonSortie()),
                  action
                )
              } catch {
                setErreurDoc("Génération du PDF impossible.")
              } finally {
                setBusyDoc("")
              }
            }
            const genererBonExcel = async () => {
              setBusyDoc("excel")
              setErreurDoc("")
              try {
                await genererExcelBonSortie(
                  modeleBonSortie(await chargerBonSortie())
                )
              } catch {
                setErreurDoc("Génération du fichier Excel impossible.")
              } finally {
                setBusyDoc("")
              }
            }
            // PORTAL : la modale est rendue sur `document.body`. Dans la carte
            // `.cm-panel`, le `backdrop-filter` crée un bloc conteneur qui
            // réduisait le `position: fixed` à la carte — la fiche s'ouvrait
            // alors hors de vue (ou pas du tout à l'écran).
            return createPortal(
              <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
                <div className="cm-modal border bg-popover w-full max-w-3xl max-h-[90vh] overflow-y-auto">
                  <div className="flex items-start justify-between p-6 border-b border-border">
                    <div>
                      <h3 className="text-lg text-card-foreground flex items-center gap-2">
                        <ArrowUpDown className="h-5 w-5 text-primary" />
                        Détails — <span className="font-mono">{groupe.reference}</span>
                      </h3>
                      <p className="text-sm text-muted-foreground mt-1">
                        {estArrivee
                          ? "Arrivée matériel — trace et pièce d'entrée"
                          : "Sortie — trace et pièce de sortie"}
                      </p>
                    </div>
                    <button
                      onClick={() => setShowDetails(null)}
                      className="text-muted-foreground hover:text-foreground transition-colors"
                      aria-label="Fermer"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="p-6 space-y-6">
                    {/* Trace de traçabilité */}
                    <div className="grid gap-4 sm:grid-cols-2">
                      {[
                        { label: "Type", value: groupe.type },
                        { label: "Dernière action", value: groupe.action },
                        { label: "Agent", value: groupe.agent },
                        {
                          label: "Date / heure",
                          value: `${groupe.date}${groupe.heure ? ` ${groupe.heure}` : ""}`,
                        },
                        { label: "Statut", value: groupe.statut },
                        { label: "Matériel", value: groupe.equipement },
                        { label: "Quantité", value: String(groupe.quantite) },
                        { label: "Direction", value: groupe.direction || "—" },
                        // Lien enregistré en base : la demande d'origine.
                        ...(piece?.demandeReference
                          ? [
                              {
                                label: "Demande liée",
                                value: piece.demandeReference,
                              },
                            ]
                          : []),
                      ].map((champ) => (
                        <div key={champ.label}>
                          <div className="text-sm text-muted-foreground mb-1">
                            {champ.label}
                          </div>
                          <div className="text-card-foreground">{champ.value}</div>
                        </div>
                      ))}
                    </div>

                    {groupe.traces[0]?.observations && (
                      <div>
                        <div className="text-sm text-muted-foreground mb-1">
                          Observations
                        </div>
                        <div className="text-card-foreground">
                          {groupe.traces[0]?.observations}
                        </div>
                      </div>
                    )}

                    {/* Traces regroupées : la liste n'affiche qu'une ligne par
                        pièce, le détail de chaque étape reste consultable ici. */}
                    <div className="border-t border-border pt-4">
                      <h4 className="text-base text-card-foreground mb-3">
                        Traces ({groupe.traces.length})
                      </h4>
                      <div className="overflow-x-auto border border-border rounded-lg">
                        <table className="w-full">
                          <thead>
                            <tr className="border-b border-border bg-muted/20">
                              <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                                Action
                              </th>
                              <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                                Agent
                              </th>
                              <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                                Date / heure
                              </th>
                              <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                                Statut
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {groupe.traces.map((trace) => (
                              <tr
                                key={trace.id}
                                className="border-b border-border last:border-b-0"
                              >
                                <td className="py-2 px-3 text-sm text-card-foreground">
                                  {trace.action}
                                </td>
                                <td className="py-2 px-3 text-sm text-card-foreground">
                                  {trace.agent}
                                </td>
                                <td className="py-2 px-3 text-sm text-card-foreground">
                                  {trace.date}
                                  {trace.heure ? ` ${trace.heure}` : ""}
                                </td>
                                <td className="py-2 px-3 text-sm text-card-foreground">
                                  {trace.statut}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* Pièce liée */}
                    {piece ? (
                      <div className="border-t border-border pt-4">
                        <h4 className="text-base text-card-foreground mb-3">
                          {estArrivee ? "Arrivée matériel" : "Sortie"} —{" "}
                          <span className="font-mono">{piece.reference}</span>
                        </h4>
                        <div className="grid gap-4 sm:grid-cols-2 mb-4">
                          {(estArrivee
                            ? [
                                { label: "Fournisseur", value: piece.fournisseur || "—" },
                                { label: "Bon de livraison", value: piece.bonLivraison || "—" },
                                { label: "Direction", value: piece.direction },
                                { label: "Service", value: piece.service },
                              ]
                            : [
                                { label: "Détenteur", value: piece.detenteur || "—" },
                                { label: "Fonction", value: piece.detenteurFonction || "—" },
                                { label: "Direction", value: piece.direction },
                                { label: "Service", value: piece.service },
                              ]
                          ).map((champ) => (
                            <div key={champ.label}>
                              <div className="text-sm text-muted-foreground mb-1">
                                {champ.label}
                              </div>
                              <div className="text-card-foreground">{champ.value}</div>
                            </div>
                          ))}
                        </div>

                        {piece.lignes.length > 0 && (
                          <div className="overflow-x-auto border border-border rounded-lg">
                            <table className="w-full">
                              <thead>
                                <tr className="border-b border-border bg-muted/20">
                                  <th className="text-left py-2 px-3 text-xs text-muted-foreground">
                                    Désignation
                                  </th>
                                  <th className="text-right py-2 px-3 text-xs text-muted-foreground">
                                    Qté
                                  </th>
                                </tr>
                              </thead>
                              <tbody>
                                {piece.lignes.map((ligne, index) => (
                                  <tr
                                    key={index}
                                    className="border-b border-border last:border-b-0"
                                  >
                                    <td className="py-2 px-3 text-sm text-card-foreground">
                                      {ligne.designation}
                                    </td>
                                    <td className="py-2 px-3 text-sm text-card-foreground text-right">
                                      {ligne.quantite}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="border-t border-border pt-4 text-sm text-muted-foreground">
                        Pièce liée non disponible : elle n'est pas lisible par
                        votre rôle ou n'est plus accessible.
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 p-6 border-t border-border sticky bottom-0 bg-card">
                    {erreurDoc && (
                      <span className="mr-auto text-xs text-red-600 dark:text-red-400">
                        {erreurDoc}
                      </span>
                    )}
                    {/* Bon de sortie de la pièce liée : PDF et Excel. */}
                    {!estArrivee && piece?.documentId && (
                      <>
                        <button
                          onClick={() => genererBonPdf("preview")}
                          disabled={busyDoc !== ""}
                          className="inline-flex items-center gap-2 px-3 py-2 text-sm border border-border rounded-lg hover:bg-muted disabled:opacity-50 transition-colors"
                          title="Ouvrir le bon de sortie en PDF"
                        >
                          {busyDoc === "pdf" ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <FileDown className="h-4 w-4" />
                          )}
                          Voir PDF
                        </button>
                        <button
                          onClick={() => genererBonPdf("download")}
                          disabled={busyDoc !== ""}
                          className="inline-flex items-center gap-2 px-3 py-2 text-sm border border-border rounded-lg hover:bg-muted disabled:opacity-50 transition-colors"
                          title="Télécharger le bon de sortie en PDF"
                        >
                          <Download className="h-4 w-4" />
                          Télécharger PDF
                        </button>
                        <button
                          onClick={genererBonExcel}
                          disabled={busyDoc !== ""}
                          className="inline-flex items-center gap-2 px-3 py-2 text-sm border border-border rounded-lg hover:bg-muted disabled:opacity-50 transition-colors"
                          title="Exporter le bon de sortie en classeur Excel"
                        >
                          {busyDoc === "excel" ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <FileSpreadsheet className="h-4 w-4" />
                          )}
                          Exporter Excel
                        </button>
                      </>
                    )}
                    <button
                      onClick={() => setShowDetails(null)}
                      className="px-4 py-2 text-sm border border-border rounded-lg hover:bg-muted transition-colors"
                    >
                      Fermer
                    </button>
                  </div>
                </div>
              </div>,
              document.body
            )
          })()}
        </div>
      </div>
    </div>
  );
}