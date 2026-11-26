import { SimpleSidebar } from "./SimpleSidebar"
import { Dashboard } from "./Dashboard"
import { MaterialEntry } from "./MaterialEntry"
import { formatDelaiSync, useDerniereSync } from "../lib/lastSync"
import { Equipment } from "./Equipment"
import { Journal } from "./Journal"
import { Distribution } from "./Distribution"
import { Movements } from "./Movements"
import { Departments } from "./Departments"
import { Requests } from "./Requests"
import { EntriesPage } from "./EntriesPage"
import { TransfertsPage } from "./TransfertsPage"
import { ExitsPage } from "./ExitsPage"
import { EcranReception } from "./reception/EcranReception"
import { Reports } from "./Reports"
import { MiniJournalDirection } from "./MiniJournalDirection"
import { Users } from "./Users"
import { Settings } from "./Settings"
import { ThemeToggle } from "./ThemeToggle"
import { NotificationBell } from "./NotificationBell"
import { BoutonDeconnexion } from "./BoutonDeconnexion"
import { Menu, Sparkles, X } from "lucide-react"
import logo from "../../assets/logo.png"
import { useState, useEffect } from "react"
import { User } from "../App"
import { EVENEMENT_OUVRIR_ASSISTANT } from "../lib/assistant"
import { fetchDemandesDetail, type DemandeRecord } from "../lib/demandes"
import { ROLES_CONFIG, AppRole } from "../types/roles"
import { ErrorBoundary } from "./ErrorBoundary"
import { VisiteGuidee } from "./VisiteGuidee"
import { sortiesActionsStore } from "../lib/sortiesActionsStore"

interface DashboardLayoutProps {
  user: User
  onLogout: () => void
  notificationVersion?: number
}

export function DashboardLayout({ user, onLogout, notificationVersion = 0 }: DashboardLayoutProps) {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  // Horodatage RÉEL de la dernière relecture serveur réussie (alimenté par
  // l'écran Réception de Matériel) — le pied de page n'affichait qu'un « il y a
  // 2 min » écrit en dur, quel que soit l'état réel.
  const derniereSync = useDerniereSync()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [activeSection, setActiveSection] = useState("dashboard")
  const [isMobile, setIsMobile] = useState(false)
  // Lien « Demande associée » ouvert depuis la page Sorties
  const [requestDetailId, setRequestDetailId] = useState<number | null>(null)
  // Pièce à ouvrir dans l'écran Arrivée Matériel, demandée par un clic sur une
  // notification de la cloche du navbar (les 3 rôles du flux de réception).
  const [entreeCibleId, setEntreeCibleId] = useState<string | number | null>(null)
  // Demande à ouvrir dans l'écran Demandes, demandée par un clic sur une
  // notification « nouvelle demande » de la cloche (dépositaire général).
  const [demandeCibleId, setDemandeCibleId] = useState<string | null>(null)
  // Sortie à ouvrir dans l'espace Distribution, demandée par un clic sur une
  // notification de préparation (magasinier) ou d'autorisation (logistique).
  const [sortieCibleId, setSortieCibleId] = useState<string | number | null>(null)
  // Transfert à ouvrir en fiche détaillée, demandée par un clic sur une
  // notification de transfert de la cloche.
  const [transfertCible, setTransfertCible] = useState<{
    documentId?: string
    reference?: string
  } | null>(null)
  // Demande APPROUVÉE à transformer en ordre de sortie (étape 3) : posée par
  // l'écran Décision (clic « Créer l'ordre de sortie »), elle ouvre la page
  // Distribution sur l'onglet « Ordres de sortie » avec le formulaire prérempli.
  const [ordreSortieDemande, setOrdreSortieDemande] = useState<DemandeRecord | null>(null)
  const [demandesEnAttente, setDemandesEnAttente] = useState<DemandeRecord[]>([])

  // Navigation programmatique depuis un écran (ex. PV de réception → journal).
  // Passée aux écrans via la prop onNavigate.

  // Fonctionnalité : config du rôle connecté
  const userRole = (user.role || 'depositaire') as AppRole
  const roleConfig = ROLES_CONFIG[userRole]

  // Detect mobile screen size
  useEffect(() => {
    const checkScreenSize = () => {
      setIsMobile(window.innerWidth < 1024)
      if (window.innerWidth < 1024) {
        setSidebarOpen(false)
      } else {
        setSidebarOpen(true)
      }
    }

    checkScreenSize()
    window.addEventListener('resize', checkScreenSize)
    return () => window.removeEventListener('resize', checkScreenSize)
  }, [])

  // Fonctionnalité : si la section active n'est pas autorisée pour ce rôle, revenir au tableau de bord
  // (admin : tout autorisé ; rôle "staff" : interface dédiée StaffDashboardLayout)
  useEffect(() => {
    const isAdmin = user.role === 'admin'
    const isStaff = user.role === 'staff'
    // Pages retirées de l'interface admin : même un lien interne ou une
    // notification ne doit pas les ouvrir.
    const sectionsInterditesAdmin = [
      'entries',
      'exits',
      'requests',
      'distribution',
    ]
    if (
      isAdmin &&
      sectionsInterditesAdmin.includes(activeSection)
    ) {
      setActiveSection("dashboard")
      return
    }
    if (
      !isAdmin &&
      !isStaff &&
      (activeSection === "users" ||
        (roleConfig?.pages && !roleConfig.pages.includes(activeSection)))
    ) {
      setActiveSection("dashboard")
    }
  }, [user.role, roleConfig, activeSection])

  // Le compteur du dépositaire représente les demandes encore à décider,
  // indépendamment de l'état « lu » des notifications d'information.
  useEffect(() => {
    if (user.role !== "depositaire") {
      setDemandesEnAttente([])
      return
    }

    let annule = false
    const recharger = async () => {
      const resultat = await fetchDemandesDetail()
      if (!annule && resultat.ok) {
        setDemandesEnAttente(
          resultat.demandes.filter((demande) => demande.statut === "En attente")
        )
      }
    }

    void recharger()
    const intervalle = window.setInterval(recharger, 30000)
    window.addEventListener("focus", recharger)
    return () => {
      annule = true
      window.clearInterval(intervalle)
      window.removeEventListener("focus", recharger)
    }
  }, [user.id, user.role, activeSection, notificationVersion])

  const renderContent = () => {
    switch (activeSection) {
      case "dashboard":
        return <Dashboard user={user} />
      case "arrivee":
        return (
          <MaterialEntry
            user={user}
            onNavigate={handleSectionChange}
            entreeCibleId={entreeCibleId}
            onEntreeCibleConsumed={() => setEntreeCibleId(null)}
          />
        )
      case "entries":
        return <EntriesPage user={user} />
      case "transferts":
        return (
          <TransfertsPage
            user={user}
            cible={transfertCible}
            onCibleOuverte={() => setTransfertCible(null)}
          />
        )
      case "exits":
        return (
          <ExitsPage
            user={user}
            onViewRequest={(id) => {
              setRequestDetailId(id)
              setActiveSection("requests")
            }}
          />
        )
      case "journal":
        return <Journal role={user.role} />
      case "journalDirection":
        return <MiniJournalDirection user={user} />
      case "equipment":
        return <Equipment user={user} />
      case "reception":
        return <EcranReception user={user} onNavigate={handleSectionChange} />
      case "distribution":
        return (
          <Distribution
            initialDemande={ordreSortieDemande}
            onInitialDemandeConsumed={() => setOrdreSortieDemande(null)}
            sortieCibleId={sortieCibleId}
            onSortieCibleConsumed={() => setSortieCibleId(null)}
          />
        )
      case "movements":
        return <Movements />
      case "departments":
        return (
          <Departments
            readOnly={user.role !== 'admin'}
            canCreateDirection={user.role === 'admin'}
          />
        )
      case "requests":
        return (
          <Requests
            user={user}
            detailRequestId={requestDetailId ?? undefined}
            onDetailConsumed={() => setRequestDetailId(null)}
            demandeCibleId={demandeCibleId ?? undefined}
            onDemandeCibleConsumed={() => setDemandeCibleId(null)}
            onDemandesEnAttenteChange={setDemandesEnAttente}
            onCreerOrdreSortie={handleCreerOrdreSortie}
          />
        )
      case "reports":
        return <Reports user={user} />
      case "users":
        return <Users user={user} />
      case "settings":
        return <Settings />
      default:
        return <Dashboard user={user} />
    }
  }

  const handleSectionChange = (section: string) => {
    setActiveSection(section)
    // Une navigation classique invalide la pièce demandée par une notification :
    // l'utilisateur choisit librement son écran d'arrivée.
    setEntreeCibleId(null)
    // …ainsi que la demande visée par une notification : elle ne doit être
    // ouverte que par le clic correspondant.
    setDemandeCibleId(null)
    // …ainsi que la sortie visée par une notification de préparation/autorisation.
    setSortieCibleId(null)
    // …ainsi que la demande en attente de transformation en ordre de sortie :
    // seul un clic sur « Créer l'ordre de sortie » doit ouvrir le formulaire
    // prérempli.
    setOrdreSortieDemande(null)
    if (section !== "requests") {
      setRequestDetailId(null)
    }
    if (isMobile) {
      setMobileMenuOpen(false)
    }
  }

  // Ouverture d'une pièce depuis une notification : afficher Arrivée Matériel
  // directement sur le bon de livraison concerné, pas sur le tableau de bord.
  const handleOuvrirNotification = (entreeId: string | number) => {
    setEntreeCibleId(entreeId)
    setActiveSection("arrivee")
    if (isMobile) {
      setMobileMenuOpen(false)
    }
  }

  // Ouverture d'une DEMANDE depuis une notification « nouvelle demande » de
  // la cloche : la cible est posée AVANT le changement d'écran (handleSectionChange
  // effacerait toute cible), pour que l'écran Demandes s'ouvre directement sur
  // la demande concernée.
  const handleOuvrirDemande = (demandeDocumentId: string) => {
    setDemandeCibleId(demandeDocumentId)
    setActiveSection("requests")
    if (isMobile) {
      setMobileMenuOpen(false)
    }
  }

  // Ouverture d'une SORTIE depuis une notification de préparation/autorisation :
  // on pose la cible, on déclenche un rafraîchissement immédiat du store partagé
  // pour récupérer les données en temps réel, puis on navigue vers Distribution.
  const handleOuvrirSortieNotification = (sortieId?: string | number) => {
    if (sortieId != null) {
      setSortieCibleId(sortieId)
    }
    // Rafraîchissement immédiat pour que l'onglet « À préparer » affiche
    // les données à jour sans attendre le prochain sondage (20 s).
    void sortiesActionsStore.refresh()
    setActiveSection("distribution")
    if (isMobile) {
      setMobileMenuOpen(false)
    }
  }

  // Étape 3 : le dépositaire clique sur « Créer l'ordre de sortie » dans
  // l'écran Décision → on ouvre Distribution sur l'onglet « Ordres de sortie »,
  // où le formulaire se préremplit avec la demande. La cible est posée AVANT le
  // changement d'écran (handleSectionChange l'effacerait).
  const handleCreerOrdreSortie = (demande: DemandeRecord) => {
    setOrdreSortieDemande(demande)
    setActiveSection("distribution")
    if (isMobile) {
      setMobileMenuOpen(false)
    }
  }

  return (
    <div className="cm-shell flex h-screen w-full">
      {/* Mobile Overlay */}
      {isMobile && mobileMenuOpen && (
        <div
          className="cm-overlay fixed inset-0 z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div className={`
        ${isMobile ? 'fixed' : 'relative'}
        ${isMobile && !mobileMenuOpen ? '-translate-x-full' : 'translate-x-0'}
        ${isMobile ? 'z-50' : ''}
        ${!isMobile && !sidebarOpen ? '-translate-x-full' : ''}
        transition-transform duration-300 ease-in-out
        cm-sidebar-w
      `}>
        <SimpleSidebar
          activeSection={activeSection}
          onSectionChange={handleSectionChange}
          user={user}
          demandesEnAttenteCount={demandesEnAttente.length}
          isMobile={isMobile}
          onClose={() => setMobileMenuOpen(false)}
        />
      </div>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Header */}
        <header className="cm-topbar flex items-center justify-between gap-3 p-3 sm:p-4 shrink-0">
          <div className="flex items-center gap-3 sm:gap-4">
            <button
              onClick={() => {
                if (isMobile) {
                  setMobileMenuOpen(!mobileMenuOpen)
                } else {
                  setSidebarOpen(!sidebarOpen)
                }
              }}
              data-guide="menu"
              className="cm-btn-ghost inline-flex items-center justify-center h-9 w-9 rounded-lg transition-colors"
            >
              {isMobile && mobileMenuOpen ? (
                <X className="h-4 w-4" />
              ) : (
                <Menu className="h-4 w-4" />
              )}
              <span className="sr-only">Toggle sidebar</span>
            </button>
            {(!sidebarOpen || isMobile) && (
              <div className="flex items-center gap-2">
                <img src={logo} alt="Logo ComptaMatiere" style={{ width: "2rem", height: "2rem" }} />
                <span className="cm-title text-base hidden sm:inline">ComptaMatiere</span>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Identité : pastille d'initiales + nom/rôle, puis séparateur */}
            <div className="hidden md:flex items-center gap-2.5">
              <span
                aria-hidden
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-border/70 bg-muted/60 text-[11px] font-semibold uppercase tracking-wide text-foreground"
              >
                {(user.name || "?")
                  .split(/\s+/)
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((mot) => mot[0])
                  .join("")}
              </span>
              <div className="flex min-w-0 flex-col items-end leading-tight">
                <span className="text-sm font-medium text-foreground truncate max-w-[220px]">
                  {user.name}
                </span>
                <span className="text-xs text-muted-foreground truncate max-w-[220px]">
                  {user.role === 'demandeur'
                    ? `${user.directionName || user.department || 'Direction non renseignee'}`
                    : roleConfig?.label ||
                      (user.role === 'admin' ? 'Administrateur - donnees en consultation' : user.department)}
                </span>
              </div>
            </div>

            <span
              aria-hidden
              className="hidden md:block h-7 w-px shrink-0 bg-border/70"
            />

            {/* Assistant IA : ouvre le panneau conversationnel, disponible sur
                toutes les pages. Le contexte (nom, rôle, actions) est recalculé
                côté serveur à chaque message. */}
            <button
              type="button"
              onClick={() =>
                window.dispatchEvent(new Event(EVENEMENT_OUVRIR_ASSISTANT))
              }
              data-guide="assistant"
              className="cm-btn-ghost inline-flex h-9 items-center justify-center gap-1.5 rounded-lg px-2.5 transition-colors"
              title="Ouvrir l'assistant IA"
              aria-label="Ouvrir l'assistant IA"
            >
              <Sparkles className="h-4 w-4" />
              <span className="hidden lg:inline text-xs font-medium">
                Assistant
              </span>
            </button>

            {/* Notifications : actions en attente du rôle + informations. Un clic sur une
                notification de réception ouvre la pièce dans Arrivée Matériel ; une
                notification de sortie acceptée (dépositaire) ouvre Distribution ; une
                notification de préparation/autorisation (magasinier/logistique) ouvre
                Distribution avec rafraîchissement temps réel ; une notification
                « nouvelle demande » ouvre la demande concernée. */}
            <span className="inline-flex" data-guide="notifications">
              <NotificationBell
                user={user}
                demandesEnAttente={demandesEnAttente}
                version={notificationVersion}
                onOpenEntree={handleOuvrirNotification}
                onOpenSortie={handleOuvrirSortieNotification}
                onOpenDemande={handleOuvrirDemande}
                onOpenTransfert={(cible) => {
                  setTransfertCible(cible ?? null)
                  setActiveSection("transferts")
                }}
                onOpenDirection={() => setActiveSection("departments")}
              />
            </span>

            {/* Theme Toggle */}
            <span className="inline-flex" data-guide="theme">
              <ThemeToggle />
            </span>

            {/* Logout : confirmation en pop-over sous l'icône */}
            <span className="inline-flex" data-guide="logout">
              <BoutonDeconnexion onLogout={onLogout} />
            </span>
          </div>
        </header>

        {/* Main Content */}
        <main className="flex-1 overflow-auto cm-scroll">
          <ErrorBoundary
            title="Impossible de charger la page."
            message="Le module demandé n'a pas pu s'afficher. Réessayez ou revenez au tableau de bord."
            onRetry={() => setActiveSection("dashboard")}
          >
            {renderContent()}
          </ErrorBoundary>
        </main>

        {/* Status Bar - Hidden on mobile */}
        <footer className="cm-statusbar px-4 sm:px-6 py-2 shrink-0 hidden sm:block">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <span className="cm-dot cm-dot-live" aria-hidden />
                <span>Connecté</span>
              </div>
              <div className="hidden md:block">
                Dernière sync : {formatDelaiSync(derniereSync)}
              </div>
            </div>
            <div className="flex items-center gap-4">
              <div className="hidden lg:block">Version 1.0.0</div>
              <div className="hidden xl:block">© 2025 ComptaMatiere</div>
            </div>
          </div>
        </footer>
      </div>

      {/* Visite guidée : démarre seule après connexion / changement du mot de
          passe temporaire, reprend sur les boutons restants. Le composant
          ouvre le menu si le bouton à montrer est hors écran. */}
      <VisiteGuidee
        role={user.role}
        onSectionChange={handleSectionChange}
        onAfficherMenu={() => {
          if (isMobile) setMobileMenuOpen(true)
          else setSidebarOpen(true)
        }}
        onMasquerMenu={() => {
          if (isMobile) setMobileMenuOpen(false)
        }}
      />
    </div>
  )
}
