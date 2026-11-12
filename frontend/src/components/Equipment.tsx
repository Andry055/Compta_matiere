import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Camera,
  Package,
  RefreshCw,
  Search,
  Plus,
  Edit,
  Trash2,
  Eye,
  Filter,
  X,
  Grid3X3,
  BarChart3,
} from "lucide-react";
import { AddEquipmentModal } from "./AddEquipmentModal";
import { Button } from "./ui/button";
import { AllEquipmentModal } from "./AllEquipmentModal";
import { EquipmentActions } from "./EquipmentActions";
import { User as UserType } from "../App";
import { JournalEntry } from "../types/accounting";
import {
  MaterialOption,
  uploadPhotosMateriel,
} from "../lib/api";
import { toast } from "sonner";
import { Message } from "./ui/message";
import { useMaterialsLive } from "../lib/useMaterialsLive";
import { formatDelaiSyncExact } from "../lib/lastSync";

interface EquipmentItem {
  id: number | string;
  name: string;
  serialNumber: string;
  category: string;
  status: "Disponible" | "Attribué" | "Maintenance" | "Retiré";
  department: string;
  /** Direction de rattachement (relation `direction` de la fiche matériel). */
  direction?: string;
  /** Service de rattachement (relation `service` de la fiche matériel). */
  service?: string;
  assignedTo?: string;
  purchaseDate: string;
  value: number;
  image: string;
  supplier?: string;
  warranty?: string;
  specifications?: string;
  notes?: string;
  // Nouvelles propriétés du journal comptable
  numeroOrdre?: string;
  pieceJustificative?: string;
  numeroNomenclature?: string;
  brand?: string;
  model?: string;
  /** Quantité disponible à la demande (vue lecture seule du Demandeur) */
  quantity?: number;
  /** Localisation physique (vue lecture seule du Demandeur) */
  location?: string;
  /** Photo de RÉFÉRENCE de la fiche (champ media `photos` de material).
   *  Absente = vignette générique, aucun blocage d'affichage. */
  photo?: string;
  /** Id NUMÉRIQUE de la fiche côté serveur : valeur attendue dans `refId`
   *  de POST /api/upload pour rattacher une nouvelle photo. */
  serverId?: number;
}

// Mock current user - in real app this would come from props
const mockCurrentUser: UserType = {
  id: "1",
  name: "Admin User",
  email: "admin@comptamatiere.com",
  role: "admin",
  department: "IT",
  permissions: [
    "equipment.view",
    "equipment.edit",
    "equipment.delete",
    "equipment.create",
  ],
};

interface NewEquipmentData {
  name: string;
  serialNumber: string;
  category: string;
  status: "Disponible" | "Attribué" | "Maintenance" | "Retiré";
  department: string;
  assignedTo?: string;
  purchaseDate: string;
  value: number;
  supplier: string;
  warranty: string;
  specifications: string;
  notes: string;
  image?: string;
}

export const mockEquipment: EquipmentItem[] = [
  {
    id: 1,
    name: "Ordinateur portable HP EliteBook",
    serialNumber: "HP240501A",
    category: "Informatique",
    status: "Attribué",
    department: "IT - Développement",
    assignedTo: "Marie Dubois",
    purchaseDate: "2023-01-15",
    value: 1200,
    image:
      "https://images.unsplash.com/photo-1541807084-5c52b6b3adef?w=80&h=80&fit=crop&crop=center",
    supplier: "TechnoFournisseur SARL",
    warranty: "3 ans jusqu'au 2026-01-15",
    specifications: "Intel Core i7, 16GB RAM, SSD 512GB",
    notes: "Configuration développement",
    numeroOrdre: "2023-001",
    pieceJustificative: "BC-2023-015",
    numeroNomenclature: "INFO-001",
    brand: "HP",
    model: "EliteBook 840",
    quantity: 0,
    location: "Bureau IT - Développement",
  },
  {
    id: 2,
    name: "Clavier mécanique Logitech",
    serialNumber: "LG789456",
    category: "Périphériques",
    status: "Disponible",
    department: "Stock",
    purchaseDate: "2023-03-20",
    value: 120,
    image:
      "https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=80&h=80&fit=crop&crop=center",
    supplier: "Bureau Solutions",
    warranty: "2 ans",
    specifications: "Switches Cherry MX Blue, rétroéclairage RGB",
    notes: "Excellent état",
    numeroOrdre: "2023-002",
    pieceJustificative: "BC-2023-020",
    numeroNomenclature: "PER-001",
    brand: "Logitech",
    model: "MX Mechanical",
    quantity: 25,
    location: "Magasin central",
  },
  {
    id: 3,
    name: 'Écran Dell UltraSharp 24"',
    serialNumber: "DL987321",
    category: "Affichage",
    status: "Maintenance",
    department: "IT - Support",
    purchaseDate: "2022-11-10",
    value: 320,
    image:
      "https://images.unsplash.com/photo-1527443224154-c4a3942d3acf?w=80&h=80&fit=crop&crop=center",
    supplier: "Digital Store",
    warranty: "Expirée",
    specifications: "24'' IPS, 1920x1080, USB-C",
    notes: "Pixels morts détectés",
    numeroOrdre: "2022-045",
    pieceJustificative: "BC-2022-110",
    numeroNomenclature: "AFF-001",
    brand: "Dell",
    model: "UltraSharp U2422H",
    quantity: 0,
    location: "Atelier de réparation",
  },
  {
    id: 4,
    name: "Imprimante laser Canon",
    serialNumber: "CN445678",
    category: "Impression",
    status: "Attribué",
    department: "Finance - Comptabilité",
    assignedTo: "Sophie Bernard",
    purchaseDate: "2023-02-05",
    value: 450,
    image:
      "https://images.unsplash.com/photo-1612198188060-c7c2a3b66eae?w=80&h=80&fit=crop&crop=center",
    supplier: "Office Equipment Co.",
    warranty: "1 an",
    specifications: "Laser couleur, Wifi, Recto-verso",
    notes: "Usage intensif",
    numeroOrdre: "2023-015",
    pieceJustificative: "BC-2023-025",
    numeroNomenclature: "IMP-001",
    brand: "Canon",
    model: "i-SENSYS LBP623Cdw",
    quantity: 0,
    location: "Service Comptabilité",
  },
  {
    id: 5,
    name: "Téléphone IP Cisco",
    serialNumber: "CS789012",
    category: "Communication",
    status: "Disponible",
    department: "Stock",
    purchaseDate: "2023-04-12",
    value: 180,
    image:
      "https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=80&h=80&fit=crop&crop=center",
    supplier: "Tech Partners",
    warranty: "5 ans",
    specifications: "VoIP, écran couleur, PoE",
    notes: "Neuf dans l'emballage",
    numeroOrdre: "2023-035",
    pieceJustificative: "BC-2023-050",
    numeroNomenclature: "COM-001",
    brand: "Cisco",
    model: "IP Phone 7841",
    quantity: 12,
    location: "Magasin central",
  },
];

// ---------------------------------------------------------------------------
// Mapping API réelle -> EquipmentItem (GET /api/materials, source commune avec
// le tableau de bord). Champs serveur : designation, numero_serie, nomenclature,
// categorie.nom, statut, quantite_stock, valeur_unitaire, createdAt.
// ---------------------------------------------------------------------------

/** Statut serveur -> statut affiché (même vocabulaire que les mocks). */
function statutServeurVersAffiche(statut?: string): EquipmentItem["status"] {
  switch (statut) {
    case "distribue":
      return "Attribué";
    case "maintenance":
      return "Maintenance";
    case "reforme":
    case "sortie":
      return "Retiré";
    case "en_stock":
    default:
      return "Disponible";
  }
}

/** Date d'achat affichée : pas de champ dédié côté material — la date de
 *  création de la fiche matériel sert de repli. */
function dateAchatAffichee(m: MaterialOption): string {
  return m.dateCreation ? m.dateCreation.slice(0, 10) : "";
}

function materielVersEquipmentItem(m: MaterialOption): EquipmentItem {
  // Photo de RÉFÉRENCE de la fiche (première sert de vignette) ; sinon repli
  // sur la photo de la LIGNE d'entrée rattachée à la fiche (relation
  // `materiel`), sinon icône neutre — jamais d'image Unsplash inventée.
  const photo = m.photos?.[0] || m.photoDeLigne || undefined;
  // Rattachement organisationnel lu depuis la base (relations direction /
  // service de la fiche matériel). `department` reste renseigné pour les
  // écrans qui affichent une seule ligne d'organisation (direction).
  const direction = m.direction || "—";
  const service = m.service || "—";
  return {
    id: m.documentId, // identifiant stable côté serveur (documentId)
    serverId: m.id,
    name: m.designation,
    serialNumber: m.numeroSerie || m.nomenclature || m.documentId,
    category: m.categorie || "Non classé",
    status: statutServeurVersAffiche(m.statut),
    department: direction,
    direction,
    service,
    purchaseDate: dateAchatAffichee(m),
    value: m.valeurUnitaire ?? 0,
    photo,
    image: photo || "",
    supplier: "—",
    warranty: "—",
    specifications: "—",
    notes: "—",
    numeroNomenclature: m.nomenclature,
    quantity: m.quantiteStock ?? 0, // le STOCK RÉEL piloté par appliquerImpactStock
    location: m.localisation || "—",
  };
}

/** Fichier image → Data URL (compressée par le navigateur), forme attendue
 *  par `uploadPhotosMateriel` (même chemin que les photos des lignes). */
function fichierVersDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Lecture du fichier impossible"));
    reader.readAsDataURL(file);
  });
}

export function Equipment({ user }: { user?: UserType }) {
  const {
    materials,
    isLoading,
    isInitialError,
    isRefreshing,
    messageErreur,
    derniereSync,
    changementsQuantite,
    refresh,
  } = useMaterialsLive();

  const equipment = useMemo(
    () => materials.map(materielVersEquipmentItem),
    [materials]
  );

  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("Tous");
  const [categoryFilter, setCategoryFilter] = useState("Toutes");
  const [pageEquipement, setPageEquipement] = useState(1);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedItem, setSelectedItem] = useState<EquipmentItem | null>(null);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [showAllEquipmentModal, setShowAllEquipmentModal] = useState(false);
  // Envoi d'une photo de référence en cours (anti double-clic).
  const [photoEnCours, setPhotoEnCours] = useState(false);

  // Synchronisation de l'élément sélectionné lors d'un rafraîchissement
  useEffect(() => {
    if (selectedItem) {
      const maj = equipment.find((e) => e.id === selectedItem.id);
      if (maj) {
        setSelectedItem(maj);
      }
    }
  }, [equipment, selectedItem?.id]);

  // Carte des changements récents de quantité par documentId
  const mapChangements = useMemo(() => {
    const map = new Map<string, { ancienne: number; nouvelle: number }>();
    for (const c of changementsQuantite) {
      map.set(c.documentId, { ancienne: c.ancienne, nouvelle: c.nouvelle });
    }
    return map;
  }, [changementsQuantite]);

  // Fonctionnalité : le demandeur consulte le stock en lecture seule
  const isDemandeur = user?.role === "demandeur";

  const filteredEquipment = equipment.filter((item) => {
    if (item.status !== "Retir�" && !(Number(item.quantity) > 0)) return false;
    const matchesSearch =
      item.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      item.serialNumber.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus =
      statusFilter === "Tous" || item.status === statusFilter;
    const matchesCategory =
      categoryFilter === "Toutes" || item.category === categoryFilter;
    return matchesSearch && matchesStatus && matchesCategory;
  });

  // Réinitialise la page courante dès que les filtres changent.
  useEffect(() => {
    setPageEquipement(1);
  }, [searchTerm, statusFilter, categoryFilter]);

  const TAILLE_PAGE_EQUIPEMENT = 5;
  const nbPagesEquipement = Math.max(
    1,
    Math.ceil(filteredEquipment.length / TAILLE_PAGE_EQUIPEMENT)
  );
  const equipementsPage = filteredEquipment.slice(
    (pageEquipement - 1) * TAILLE_PAGE_EQUIPEMENT,
    pageEquipement * TAILLE_PAGE_EQUIPEMENT
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case "Disponible":
        return "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400";
      case "Attribué":
        return "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400";
      case "Maintenance":
        return "bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400";
      case "Retiré":
        return "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400";
      default:
        return "bg-gray-100 text-gray-800 dark:bg-gray-900/30 dark:text-gray-400";
    }
  };

  // Badges du Demandeur : Disponible / Affecté / Indisponible
  const getStatutDemandeur = (status: string) => {
    switch (status) {
      case "Disponible":
        return {
          label: "\u{1F7E2} Disponible",
          className:
            "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
        };
      case "Attribué":
        return {
          label: "\u{1F535} Affecté",
          className:
            "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
        };
      default:
        return {
          label: "\u{1F534} Indisponible",
          className:
            "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
        };
    }
  };

  // État physique affiché au Demandeur
  const getEtatDemandeur = (status: string) => {
    switch (status) {
      case "Disponible":
        return "Bon état";
      case "Attribué":
        return "En service";
      case "Maintenance":
        return "En réparation";
      default:
        return "Retiré";
    }
  };

  // Actions fictives désactivées : le stock évolue uniquement par le circuit d'entrée validé
  const handleAddEquipment = () => {
    /* Action fictive désactivée */
  };

  const handleDeleteEquipment = () => {
    /* Action fictive désactivée */
  };

  const handleEditEquipment = () => {
    /* Action fictive désactivée */
  };

  const handleDuplicateEquipment = () => {
    /* Action fictive désactivée */
  };

  const handleExportEquipment = () => {
    /* Action fictive désactivée */
  };

  const handleShareEquipment = () => {
    /* Action fictive désactivée */
  };

  const handleArchiveEquipment = () => {
    /* Action fictive désactivée */
  };

  const handleViewHistory = () => {
    /* Action fictive désactivée */
  };

  /**
   * Photo de RÉFÉRENCE d'une fiche matériel : envoyée par le même mécanisme
   * que les photos de contrôle des lignes d'entrée (POST /api/upload natif,
   * ref=api::material.material, field=`photos`). Un échec n'empêche jamais
   * d'afficher la fiche — seul l'ajout de photo échoue.
   */
  const handlePhotoMateriel = async (
    item: EquipmentItem,
    file: File | null | undefined
  ) => {
    if (!file) return;
    if (item.serverId == null) {
      toast.error("Fiche non identifiable", {
        description:
          "Cette fiche n'a pas encore d'identifiant serveur : rechargez la liste puis réessayez.",
      });
      return;
    }
    setPhotoEnCours(true);
    try {
      const dataUrl = await fichierVersDataUrl(file);
      const urls = await uploadPhotosMateriel(item.serverId, [dataUrl]);
      if (urls.length === 0) {
        throw new Error("Le serveur n'a renvoyé aucune URL");
      }
      toast.success("Photo de référence enregistrée", {
        description: `${item.name} — elle sert à l'identification visuelle (rapprochement, Fiche de stock).`,
      });
      // Rechargement depuis la base
      await refresh();
    } catch (err) {
      toast.error("Envoi de la photo impossible", {
        description:
          err instanceof Error ? err.message : "Erreur inconnue — réessayez.",
      });
    } finally {
      setPhotoEnCours(false);
    }
  };

  // Equipment Actions Handlers
  const handleViewEquipment = (equipment: EquipmentItem) => {
    setSelectedItem(equipment);
  };

  const totalValue = filteredEquipment.reduce(
    (sum, item) => sum + item.value,
    0
  );
  const statusCounts = equipment.reduce((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1;
    return acc;
  }, {} as Record<string, number>);

  return (
    <div className="p-3 sm:p-6 space-y-4 sm:space-y-6">
      {/* Success Message */}
      {showSuccessMessage && (
        <Message
          variant="success"
          className="fixed top-4 right-4 z-50 shadow-lg"
        >
          Équipement enregistré dans le journal comptable !
        </Message>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl tracking-tight mb-2 text-foreground">
            {isDemandeur ? "Équipements" : "Registre des Équipements"}
          </h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            {isDemandeur
              ? "Consultez les équipements disponibles et leur état"
              : "Inventaire complet avec traçabilité comptable et pièces\n            justificatives"}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <span className="text-xs text-muted-foreground hidden sm:inline">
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
          <button
            onClick={() => setShowAllEquipmentModal(true)}
            className="group relative inline-flex items-center gap-2 px-3 sm:px-4 py-2 sm:py-3 bg-gradient-to-r from-blue-600 to-blue-700 text-white rounded-lg shadow-md hover:shadow-lg hover:scale-105 active:scale-95 transition-all duration-200 text-sm"
          >
            <BarChart3 className="h-4 w-4 group-hover:scale-110 transition-transform duration-200" />
            <span className="relative font-medium hidden sm:inline">
              Vue Complète
            </span>
            <span className="relative font-medium sm:hidden">Complet</span>
          </button>
          {!isDemandeur && (
            <button
              disabled
              title="Le stock évolue uniquement par le circuit d’entrée validé (3 signatures)"
              className="opacity-50 cursor-not-allowed group relative inline-flex items-center gap-2 px-4 sm:px-6 py-2 sm:py-3 bg-muted text-muted-foreground border border-border rounded-lg text-sm sm:text-base"
            >
              <Plus className="h-4 w-4 sm:h-5 sm:w-5" />
              <span className="relative font-medium hidden sm:inline">
                Ajouter Équipement
              </span>
              <span className="relative font-medium sm:hidden">Ajouter</span>
            </button>
          )}
        </div>
      </div>

      {messageErreur && (
        <Message variant="warning" size="sm">
          {messageErreur}
        </Message>
      )}

      {isDemandeur && (
        <Message variant="info" size="sm" icon={Eye}>
          Consultation seule : la création, la modification et la suppression
          d'équipements relèvent des responsables habilités.
        </Message>
      )}

      {/* Statistics Cards */}
      <div className="grid gap-3 sm:gap-4 grid-cols-2 lg:grid-cols-4">
        <div className="cm-panel cm-panel-solid cm-panel-hover rounded-lg p-3 sm:p-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <Package className="h-6 w-6 sm:h-8 sm:w-8 p-1 sm:p-2 bg-blue-100 text-blue-600 rounded-lg dark:bg-blue-900/30 dark:text-blue-400" />
            <div>
              <div className="text-xs sm:text-sm text-muted-foreground">
                Total Équipements
              </div>
              <div className="text-lg sm:text-xl text-card-foreground">
                {equipment.length}
              </div>
            </div>
          </div>
        </div>

        <div className="cm-panel cm-panel-solid cm-panel-hover rounded-lg p-3 sm:p-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="h-6 w-6 sm:h-8 sm:w-8 p-1 sm:p-2 bg-green-100 text-green-600 rounded-lg dark:bg-green-900/30 dark:text-green-400 flex items-center justify-center text-xs">
              {statusCounts["Disponible"] || 0}
            </div>
            <div>
              <div className="text-xs sm:text-sm text-muted-foreground">
                Disponibles
              </div>
              <div className="text-lg sm:text-xl text-card-foreground">
                {statusCounts["Disponible"] || 0}
              </div>
            </div>
          </div>
        </div>

        <div className="cm-panel cm-panel-solid cm-panel-hover rounded-lg p-3 sm:p-4">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="h-6 w-6 sm:h-8 sm:w-8 p-1 sm:p-2 bg-orange-100 text-orange-600 rounded-lg dark:bg-orange-900/30 dark:text-orange-400 flex items-center justify-center text-xs">
              {statusCounts["Maintenance"] || 0}
            </div>
            <div>
              <div className="text-xs sm:text-sm text-muted-foreground">
                En Maintenance
              </div>
              <div className="text-lg sm:text-xl text-card-foreground">
                {statusCounts["Maintenance"] || 0}
              </div>
            </div>
          </div>
        </div>

        <div className="cm-panel cm-panel-solid cm-panel-hover rounded-lg p-3 sm:p-4 col-span-2 lg:col-span-1">
          <div className="flex items-center gap-2 sm:gap-3">
            <div className="h-6 w-6 sm:h-8 sm:w-8 p-1 sm:p-2 bg-purple-100 text-purple-600 rounded-lg dark:bg-purple-900/30 dark:text-purple-400 flex items-center justify-center text-xs">
              Ar
            </div>
            <div>
              <div className="text-xs sm:text-sm text-muted-foreground">
                Valeur Totale
              </div>
              <div className="text-lg sm:text-xl text-card-foreground">
                {totalValue.toLocaleString()}Ar
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Filters and Search */}
      <div className="cm-panel cm-panel-solid rounded-lg p-4 sm:p-6">
        <div className="flex flex-col gap-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Rechercher par nom ou numéro de série..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-10 pr-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring focus:border-transparent text-sm"
            />
          </div>
          <div className="flex flex-col sm:flex-row gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="flex-1 px-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring text-sm"
            >
              <option value="Tous">Tous les statuts</option>
              <option value="Disponible">Disponible</option>
              <option value="Attribué">Attribué</option>
              <option value="Maintenance">Maintenance</option>
              <option value="Retiré">Retiré</option>
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="flex-1 px-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring text-sm"
            >
              <option value="Toutes">Toutes catégories</option>
              <option value="Informatique">Informatique</option>
              <option value="Périphériques">Périphériques</option>
              <option value="Affichage">Affichage</option>
              <option value="Impression">Impression</option>
              <option value="Communication">Communication</option>
            </select>
          </div>
        </div>
      </div>

      {/* Equipment List */}
      <div className="cm-panel cm-panel-solid rounded-lg">
        <div className="p-4 sm:p-6 border-b border-border">
          <div className="flex items-center justify-between">
            <h3 className="text-lg text-card-foreground">
              Liste des Équipements ({filteredEquipment.length})
            </h3>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Filter className="h-4 w-4" />
              {filteredEquipment.length !== equipment.length && (
                <span>Filtré sur {equipment.length} équipements</span>
              )}
            </div>
          </div>
        </div>

        {/* Chargement initial du stock réel */}
        {isLoading && (
          <div className="p-10 text-center">
            <RefreshCw className="h-8 w-8 text-primary mx-auto mb-3 animate-spin" />
            <p className="text-sm text-muted-foreground">
              Chargement du stock réel depuis la base…
            </p>
          </div>
        )}

        {/* Erreur API au 1er chargement : message clair + bouton Réessayer — jamais de repli
            silencieux sur les données de démonstration. */}
        {isInitialError && !isLoading && (
          <div className="p-10 text-center">
            <AlertTriangle className="h-8 w-8 text-destructive mx-auto mb-3" />
            <h4 className="text-sm font-medium text-card-foreground mb-1">
              Impossible de charger le stock
            </h4>
            <p className="text-xs text-muted-foreground mb-4">
              Le serveur est injoignable ou a répondu par une erreur. Aucune
              donnée fictive n'est affichée à la place du stock réel.
            </p>
            <Button onClick={() => void refresh()} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Réessayer
            </Button>
          </div>
        )}

        {/* Mobile Card View */}
        {!isLoading && !isInitialError && (
        <div className="block lg:hidden p-4 space-y-4">
          {equipementsPage.map((item) => (
            <div
              key={item.id}
              className="border border-border rounded-lg p-4 space-y-3 hover:bg-muted/20 transition-colors"
            >
              <div className="flex items-center gap-3">
                {item.photo ? (
                  <img
                    src={item.photo}
                    alt={item.name}
                    className="w-12 h-12 rounded-md object-cover flex-shrink-0"
                  />
                ) : (
                  <div
                    className="w-12 h-12 rounded-md bg-muted flex items-center justify-center text-muted-foreground flex-shrink-0"
                    aria-label="Sans photo"
                  >
                    <Package className="h-6 w-6" />
                  </div>
                )}
                <div className="flex-1 min-w-0">
                  <div className="text-sm text-card-foreground truncate">
                    {item.name}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {item.serialNumber}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <div>
                  <span className="text-muted-foreground">Catégorie:</span>
                  <div className="text-card-foreground">{item.category}</div>
                </div>
                <div>
                  <span className="text-muted-foreground">Valeur:</span>
                  <div className="text-card-foreground">{item.value}Ar</div>
                </div>
                <div>
                  <span className="text-muted-foreground">Quantité:</span>
                  <div className="text-card-foreground flex items-center gap-1.5">
                    <span>{item.quantity ?? 0}</span>
                    {mapChangements.get(String(item.id)) && (
                      <span
                        data-testid={`changement-quantite-mobile-${item.id}`}
                        className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 animate-pulse"
                      >
                        {mapChangements.get(String(item.id))!.ancienne} →{" "}
                        {mapChangements.get(String(item.id))!.nouvelle}
                      </span>
                    )}
                  </div>
                </div>
                <div>
                  <span className="text-muted-foreground">Direction:</span>
                  <div className="text-card-foreground truncate">
                    {item.department || "—"}
                  </div>
                </div>
                <div>
                  <span className="text-muted-foreground">Assigné à:</span>
                  <div className="text-card-foreground truncate">
                    {item.assignedTo || "—"}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between">
                <span
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${getStatusColor(
                    item.status
                  )}`}
                >
                  {item.status}
                </span>                  <EquipmentActions
                  equipment={item}
                  currentUser={user || mockCurrentUser}
                  onView={handleViewEquipment}
                  onEdit={handleEditEquipment}
                  onDelete={handleDeleteEquipment}
                  onDuplicate={handleDuplicateEquipment}
                  onExport={handleExportEquipment}
                  onShare={handleShareEquipment}
                  onArchive={handleArchiveEquipment}
                  onViewHistory={handleViewHistory}
                />
              </div>
            </div>
          ))}
        </div>
        )}

        {/* Desktop Table View — Demandeur : consultation seule */}
        {!isLoading && !isInitialError && isDemandeur && (
          <div className="hidden lg:block p-6">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-3 px-4 text-sm text-muted-foreground">Référence</th>
                    <th className="text-left py-3 px-4 text-sm text-muted-foreground">Désignation</th>
                    <th className="text-left py-3 px-4 text-sm text-muted-foreground">Catégorie</th>
                    <th className="text-left py-3 px-4 text-sm text-muted-foreground">État</th>
                    <th className="text-left py-3 px-4 text-sm text-muted-foreground">Quantité disponible</th>
                    <th className="text-left py-3 px-4 text-sm text-muted-foreground">Statut</th>
                    <th className="text-left py-3 px-4 text-sm text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredEquipment.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-sm text-muted-foreground">
                        Aucun équipement ne correspond aux critères.
                      </td>
                    </tr>
                  ) : (
                    equipementsPage.map((item) => {
                      const direction = item.direction || "—";
                      const service = item.service || "—";
                      const badge = getStatutDemandeur(item.status);
                      return (
                        <tr
                          key={item.id}
                          className="border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors"
                        >
                          <td className="py-3 px-4 text-sm font-mono text-card-foreground">
                            {item.serialNumber}
                          </td>
                          <td className="py-3 px-4 text-sm text-card-foreground max-w-[220px] truncate">
                            {item.name}
                          </td>
                          <td className="py-3 px-4 text-sm text-card-foreground">
                            {item.category}
                          </td>
                          <td className="py-3 px-4 text-sm text-card-foreground">
                            {getEtatDemandeur(item.status)}
                          </td>
                          <td className="py-3 px-4 text-sm text-card-foreground">
                            <div className="flex items-center gap-2">
                              <span>
                                {item.status === "Disponible" ? item.quantity ?? 0 : 0}
                              </span>
                              {mapChangements.get(String(item.id)) && (
                                <span
                                  data-testid={`changement-quantite-demandeur-${item.id}`}
                                  className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 animate-pulse border border-emerald-300 dark:border-emerald-700"
                                >
                                  {mapChangements.get(String(item.id))!.ancienne} →{" "}
                                  {mapChangements.get(String(item.id))!.nouvelle}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${badge.className}`}
                            >
                              {badge.label}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-1">
                              <button
                                title="Voir les détails"
                                onClick={() => handleViewEquipment(item)}
                                className="p-1.5 rounded text-primary hover:bg-primary/10 transition-colors"
                              >
                                <Eye className="h-4 w-4" />
                              </button>
                              <EquipmentActions
                                equipment={item}
                                currentUser={user || mockCurrentUser}
                                onView={handleViewEquipment}
                                onEdit={handleEditEquipment}
                                onDelete={handleDeleteEquipment}
                                onDuplicate={handleDuplicateEquipment}
                                onExport={handleExportEquipment}
                                onShare={handleShareEquipment}
                                onArchive={handleArchiveEquipment}
                                onViewHistory={handleViewHistory}
                              />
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
        )}

        {/* Desktop Table View */}
        {!isLoading && !isInitialError && !isDemandeur && (
        <div className="hidden lg:block p-6">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Équipement
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    N° Série
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Catégorie
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Statut
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Quantité en stock
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Assigné à
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Valeur
                  </th>
                  <th className="text-left py-3 px-4 text-sm text-muted-foreground">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody>
                {equipementsPage.map((item) => (
                  <tr
                    key={item.id}
                    className="border-b border-border last:border-b-0 hover:bg-muted/30 transition-colors"
                  >
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        {item.photo ? (
                          <img
                            src={item.photo}
                            alt={item.name}
                            className="w-10 h-10 rounded-md object-cover"
                          />
                        ) : (
                          <div
                            className="w-10 h-10 rounded-md bg-muted flex items-center justify-center text-muted-foreground flex-shrink-0"
                            aria-label="Sans photo"
                          >
                            <Package className="h-5 w-5" />
                          </div>
                        )}
                        <div>
                          <div className="text-sm text-card-foreground max-w-[200px] truncate">
                            {item.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {item.purchaseDate ? `Acheté le ${item.purchaseDate}` : "—"}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-card-foreground font-mono">
                      {item.serialNumber}
                    </td>
                    <td className="py-3 px-4 text-sm text-card-foreground">
                      {item.category}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${getStatusColor(
                          item.status
                        )}`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-sm text-card-foreground">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold">
                          {item.quantity ?? 0}
                        </span>
                        {mapChangements.get(String(item.id)) && (
                          <span
                            data-testid={`changement-quantite-${item.id}`}
                            className="inline-flex items-center px-1.5 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300 animate-pulse border border-emerald-300 dark:border-emerald-700"
                          >
                            {mapChangements.get(String(item.id))!.ancienne} →{" "}
                            {mapChangements.get(String(item.id))!.nouvelle}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-4 text-sm text-card-foreground">
                      {item.assignedTo || "—"}
                    </td>
                    <td className="py-3 px-4 text-sm text-card-foreground">
                      {item.value}Ar
                    </td>
                    <td className="py-3 px-4">
                      <EquipmentActions
                        equipment={item}
                        currentUser={user || mockCurrentUser}
                        onView={handleViewEquipment}
                        onEdit={handleEditEquipment}
                        onDelete={handleDeleteEquipment}
                        onDuplicate={handleDuplicateEquipment}
                        onExport={handleExportEquipment}
                        onShare={handleShareEquipment}
                        onArchive={handleArchiveEquipment}
                        onViewHistory={handleViewHistory}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        )}

        {!isLoading && !isInitialError && filteredEquipment.length > TAILLE_PAGE_EQUIPEMENT && (
          <div className="flex items-center justify-center gap-2 p-4 border-t border-border">
            <Button
              variant="outline"
              size="sm"
              disabled={pageEquipement <= 1}
              onClick={() => setPageEquipement((p) => Math.max(1, p - 1))}
            >
              Précédent
            </Button>
            <span className="text-sm text-muted-foreground">
              Page {pageEquipement} / {nbPagesEquipement}
            </span>
            <Button
              variant="outline"
              size="sm"
              disabled={pageEquipement >= nbPagesEquipement}
              onClick={() =>
                setPageEquipement((p) => Math.min(nbPagesEquipement, p + 1))
              }
            >
              Suivant
            </Button>
          </div>
        )}

        {!isLoading && !isInitialError && filteredEquipment.length === 0 && (
          <div className="p-8 text-center">
            <Package className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h4 className="text-sm text-muted-foreground mb-2">
              Aucun équipement trouvé
            </h4>
            <p className="text-xs text-muted-foreground">
              {searchTerm ||
              statusFilter !== "Tous" ||
              categoryFilter !== "Toutes"
                ? "Aucun équipement ne correspond aux critères de recherche"
                : "Commencez par ajouter un équipement"}
            </p>
          </div>
        )}
      </div>

      {/* Equipment Detail Modal */}
      {selectedItem && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="cm-modal border bg-popover p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg text-card-foreground">
                Détails de l'équipement
              </h3>
              <button
                onClick={() => setSelectedItem(null)}
                className="text-muted-foreground hover:text-foreground transition-colors"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                {selectedItem.photo ? (
                  <img
                    src={selectedItem.photo}
                    alt={selectedItem.name}
                    className="w-16 h-16 rounded-md object-cover flex-shrink-0"
                  />
                ) : (
                  <div
                    className="w-16 h-16 rounded-md bg-muted flex items-center justify-center text-muted-foreground flex-shrink-0"
                    aria-label="Sans photo"
                  >
                    <Package className="h-8 w-8" />
                  </div>
                )}
                <div>
                  <div className="text-card-foreground">
                    {selectedItem.name}
                  </div>
                  <div className="text-sm text-muted-foreground">
                    {selectedItem.serialNumber}
                  </div>
                </div>
              </div>
              {/* Photo de référence : optionnelle, ajoutée depuis la fiche */}
              {!isDemandeur && (
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-border px-3 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors">
                    <Camera className="h-4 w-4" />
                    {photoEnCours
                      ? "Envoi de la photo…"
                      : selectedItem.photo
                      ? "Changer la photo de référence"
                      : "Ajouter une photo de référence"}
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      data-testid="input-photo-materiel"
                      disabled={photoEnCours}
                      onChange={(e) => {
                        const fichier = e.target.files?.[0];
                        e.target.value = "";
                        void handlePhotoMateriel(selectedItem, fichier);
                      }}
                    />
                  </label>
                  <span className="text-xs text-muted-foreground">
                    {selectedItem.photo
                      ? "Photo enregistrée sur la fiche (identification visuelle)."
                      : "Optionnelle — sert à identifier le matériel à l'arrivée."}
                  </span>
                </div>
              )}
              <div className="grid gap-3">
                <div>
                  <div className="text-sm text-muted-foreground">Quantité en stock</div>
                  <div className="text-card-foreground font-mono font-semibold">
                    {selectedItem.quantity ?? 0}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Catégorie</div>
                  <div className="text-card-foreground">
                    {selectedItem.category}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Statut</div>
                  <span
                    className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs ${getStatusColor(
                      selectedItem.status
                    )}`}
                  >
                    {selectedItem.status}
                  </span>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Direction</div>
                  <div className="text-card-foreground">
                    {selectedItem.department || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Assigné à</div>
                  <div className="text-card-foreground">
                    {selectedItem.assignedTo || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">
                    Date d'achat
                  </div>
                  <div className="text-card-foreground">
                    {selectedItem.purchaseDate || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-sm text-muted-foreground">Valeur</div>
                  <div className="text-card-foreground">
                    {selectedItem.value}Ar
                  </div>
                </div>
                {selectedItem.supplier && selectedItem.supplier !== "—" && (
                  <div>
                    <div className="text-sm text-muted-foreground">
                      Fournisseur
                    </div>
                    <div className="text-card-foreground">
                      {selectedItem.supplier}
                    </div>
                  </div>
                )}
                {selectedItem.warranty && selectedItem.warranty !== "—" && (
                  <div>
                    <div className="text-sm text-muted-foreground">
                      Garantie
                    </div>
                    <div className="text-card-foreground">
                      {selectedItem.warranty}
                    </div>
                  </div>
                )}
                {selectedItem.specifications && selectedItem.specifications !== "—" && (
                  <div>
                    <div className="text-sm text-muted-foreground">
                      Spécifications
                    </div>
                    <div className="text-card-foreground text-xs whitespace-pre-line">
                      {selectedItem.specifications}
                    </div>
                  </div>
                )}
                {selectedItem.notes && selectedItem.notes !== "—" && (
                  <div>
                    <div className="text-sm text-muted-foreground">Notes</div>
                    <div className="text-card-foreground text-xs">
                      {selectedItem.notes}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Equipment Modal */}
      <AddEquipmentModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSave={handleAddEquipment}
      />

      {/* All Equipment Modal */}
      <AllEquipmentModal
        isOpen={showAllEquipmentModal}
        onClose={() => setShowAllEquipmentModal(false)}
      />
    </div>
  );
}
