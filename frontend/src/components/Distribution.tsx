import React, { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "./ui/card"
import { Button } from "./ui/button"
import { Badge } from "./ui/badge"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "./ui/dialog"
import { Label } from "./ui/label"
import { Textarea } from "./ui/textarea"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs"
import { Avatar, AvatarFallback } from "./ui/avatar"
import {
  Package,
  Truck,
  Building,
  ArrowRight,
  FileText,
  Clock,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  ClipboardList,
  User,
  Users,
  Phone,
  Mail,
  Eye,
  Calendar,
  MapPin,
  Wrench,
  RefreshCw
} from "lucide-react"
import { useMaterialsLive } from "../lib/useMaterialsLive"
import { fetchSessionRole } from "@/lib/api"
import { mapStrapiUser } from "@/lib/session"
import { toast } from "sonner"
import { DecisionRequests } from "./DecisionRequests"
import { NouvelOrdreSortie } from "./distribution/NouvelOrdreSortie"
import {
  InventaireDistribution,
  LIBELLES_STATUT_STOCK,
} from "./distribution/InventaireDistribution"
import { ListeOrdresSortie } from "./distribution/ListeOrdresSortie"
import { EspaceMagasinierSorties } from "./distribution/EspaceMagasinierSorties"
import { EspaceLogistiqueSorties } from "./distribution/EspaceLogistiqueSorties"
import { sortiesActionsStore } from "@/lib/sortiesActionsStore";
import { DepositaireOrdreSortie } from "./distribution/DepositaireOrdreSortie";
import type { DemandeRecord } from "@/lib/demandes"

interface DistributionProps {
  /**
   * Demande APPROUVÉE à transformer en ordre de sortie (étape 3). Posée par
   * le parent lors du clic sur « Créer l'ordre de sortie » (écran Décision) :
   * l'onglet « Ordres de sortie » s'ouvre et le formulaire se préremplit.
   */
  initialDemande?: DemandeRecord | null;
  /** Notifie le parent que la demande a été reprise par le formulaire. */
  onInitialDemandeConsumed?: () => void;
  /** ID de la sortie visée par une notification (magasinier/logistique).
   *  Permet de basculer sur l'onglet approprié et de mettre en surbrillance. */
  sortieCibleId?: string | number | null;
  /** Notifie le parent que la sortie visée a été traitée. */
  onSortieCibleConsumed?: () => void;
}

export function Distribution({ initialDemande, onInitialDemandeConsumed, sortieCibleId, onSortieCibleConsumed }: DistributionProps) {
  const {
    materials,
    isLoading: isLoadingMaterials,
    isInitialError,
    isRefreshing,
    messageErreur,
    derniereSync,
    changementsQuantite,
    refresh: refreshMaterials
  } = useMaterialsLive();

  // Onglet actif (contrôlé) : permet de basculer vers « Ordres de sortie »
  // lorsqu'on clique sur « Ajouter à l'ordre de sortie » dans l'inventaire.
  const [activeTab, setActiveTab] = useState<string>("inventory");

  // State for nouvel ordre de sortie
  const [showNouvelOrdre, setShowNouvelOrdre] = useState<boolean>(false);
  const [nouvelOrdreReference, setNouvelOrdreReference] = useState<string | null>(null);
  const [nouvelOrdreError, setNouvelOrdreError] = useState<string | null>(null);

  // State for material selected from inventory to add to nouvel ordre
  const [selectedMaterialForNouvelOrdre, setSelectedMaterialForNouvelOrdre] = useState<MaterialOption | null>(null);

  // Fiche matériel ouverte par le bouton « Détails » : affichée telle qu'elle
  // a été lue en base, sans donnée inventée.
  const [materialDetails, setMaterialDetails] = useState<MaterialOption | null>(null);

  // Demande à reprendre dans le formulaire de l'onglet « Ordres de sortie »
  // (posée ci-dessous par l'effet d'ouverture automatique).
  const [demandeAPreRemplir, setDemandeAPreRemplir] = useState<DemandeRecord | null>(null);

  // State for user role
  const [userRole, setUserRole] = useState<string | null>(null);
  const [isLoadingRole, setIsLoadingRole] = useState<boolean>(true);

  // Fetch user role on mount
  useEffect(() => {
    const loadUserRole = async () => {
      setIsLoadingRole(true);
      try {
        // ⚠️ Ne JAMAIS comparer le LIBELLÉ du rôle Strapi (« Dépositaire par
        // service ») aux codes métier (« depositaire ») : les contrôles d'accès
        // comparent le CODE. mapStrapiUser est la source canonique du rôle
        // (connexion ET reprise de session) : on la réutilise telle quelle.
        setUserRole(mapStrapiUser(await fetchSessionRole())?.role ?? null);
      } catch (error) {
        console.error("Failed to fetch user role:", error);
        setUserRole(null);
      } finally {
        setIsLoadingRole(false);
      }
    };

    loadUserRole();
  }, []);

  // Badge de l'onglet « Ordres de sortie » : nombre d'ordres en attente de LA
  // signature du dépositaire (2/3). Même compteur serveur filtré que le badge
  // du menu : `statut = en_preparation`, signature magasinier posée, signature
  // dépositaire absente. Il n'est pas « marqué lu » : il se solde en signant.
  const [ordresASigner, setOrdresASigner] = useState<number>(0);
  useEffect(() => {
    if (userRole !== "depositaire") {
      setOrdresASigner(0);
      return;
    }
    const unsubscribe = sortiesActionsStore.subscribe((state) => {
      if (state.totalASignerDepositaire !== null) {
        setOrdresASigner(state.totalASignerDepositaire);
      }
    });
    const liberer = sortiesActionsStore.acquire({ depositaire: true });
    return () => {
      unsubscribe();
      liberer();
    };
  }, [userRole]);

  // État du filtre pour la liste des ordres de sortie (versionné pour forcer la bascule à chaque création)
  const [filtreSorties, setFiltreSorties] = useState<{ statut: string; version: number }>({
    statut: "toutes",
    version: 0,
  });

  // ── ÉTAPE 3 : ouverture automatique sur une demande à transformer ──────
  // Le dépositaire clique sur « Créer l'ordre de sortie » dans l'écran
  // Décision : on bascule TOUT SEUL sur l'onglet « Demandes de distribution »
  // et le formulaire est prérempli avec la demande (voir NouvelOrdreSortie).
  useEffect(() => {
    if (!initialDemande) return;
    setDemandeAPreRemplir(initialDemande);
    // La demande prime sur un éventuel matériel choisi dans l'inventaire.
    setSelectedMaterialForNouvelOrdre(null);
    // Bascule vers l'onglet « Demandes de distribution » où se trouve le formulaire.
    setActiveTab("requests");
    onInitialDemandeConsumed?.();
  }, [initialDemande, onInitialDemandeConsumed]);

  // ── Ouverture depuis notification (magasinier/logistique) ───────────────
  // Quand on clique sur une notification de préparation/autorisation, on
  // bascule sur l'onglet « Ordres de sortie » pour afficher la liste à jour.
  // Le rafraîchissement a déjà été déclenché par le parent (DashboardLayout)
  // via sortiesActionsStore.refresh() avant la navigation.
  useEffect(() => {
    if (sortieCibleId == null) return;
    setActiveTab("ordres");
    // On filtre sur « En préparation » pour le magasinier, « À autoriser » pour
    // le logistique — le composant ListeOrdresSortie gère le filtre via filtreSorties.
    // Le rôle est connu via userRole (chargé plus haut).
    if (userRole === "magasinier") {
      setFiltreSorties((prev) => ({ statut: "en_preparation", version: prev.version + 1 }));
    } else if (userRole === "logistique") {
      setFiltreSorties((prev) => ({ statut: "a_autoriser", version: prev.version + 1 }));
    }
    onSortieCibleConsumed?.();
  }, [sortieCibleId, userRole, onSortieCibleConsumed]);

  // Handler for successful sortie creation
  const handleNouvelOrdreSuccess = (reference: string) => {
    setNouvelOrdreReference(reference);
    setNouvelOrdreError(null);
    setShowNouvelOrdre(false);
    setSelectedMaterialForNouvelOrdre(null);
    setDemandeAPreRemplir(null);
    setFiltreSorties((prev) => ({ statut: "en_preparation", version: prev.version + 1 }));
    // Après la création depuis l'onglet « Demandes de distribution », basculer
    // sur « Ordres de sortie » pour afficher le message de succès et le filtre
    // « En préparation » de la liste des ordres.
    setActiveTab("ordres");

    // Show success toast
    toast.success("Ordre de sortie créé", {
      description: `Référence : ${reference} - En attente des 3 signatures : le stock baissera à la validation finale`
    });

    // Refresh materials to update stock and trigger sorties refresh (unique émission)
    refreshMaterials();
    window.dispatchEvent(new CustomEvent("sortie-mis-a-jour"));
  };

  // Handler for sortie creation error
  const handleNouvelOrdreError = (message: string) => {
    setNouvelOrdreError(message);
    setNouvelOrdreReference(null);
    setSelectedMaterialForNouvelOrdre(null);

    if (/ordre de sortie existe déjà pour cette demande|une demande ne porte qu'un seul ordre/i.test(message)) {
      setDemandeAPreRemplir(null);
      setShowNouvelOrdre(false);
      setFiltreSorties((prev) => ({ statut: "toutes", version: prev.version + 1 }));
      setActiveTab("ordres");
      toast.info("Cette demande a déjà un ordre de sortie", {
        description: message,
      });
      return;
    }

    // Show error toast
    toast.error("Erreur lors de la création", {
      description: message
    });
  };

  useEffect(() => {
    if (
      activeTab === "ordres" &&
      nouvelOrdreError &&
      /ordre de sortie existe déjà pour cette demande|une demande ne porte qu'un seul ordre/i.test(nouvelOrdreError)
    ) {
      void sortiesActionsStore.refresh();
    }
  }, [activeTab, nouvelOrdreError]);

  // ── Aiguillage par rôle ──────────────────────────────────────────────
  // Le magasinier dispose de SON espace : préparation + signature 1, sans
  // inventaire, sans création, sans message d'accès refusé. Les autres rôles
  // conservent la page à onglets à l'identique.
  if (userRole === "logistique") {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="flex-1 p-4 sm:p-6 overflow-auto">
          <EspaceLogistiqueSorties />
        </div>
      </div>
    );
  }

  if (userRole === "magasinier") {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="flex-1 p-4 sm:p-6 overflow-auto">
          <EspaceMagasinierSorties />
        </div>
      </div>
    );
  }

  return (
    <div
      className="flex flex-col h-full bg-background"
      style={{
        fontFamily: "'IBM Plex Sans', ui-sans-serif, system-ui, sans-serif",
      }}
    >
      <div className="flex-1 space-y-6 p-4 sm:p-6 overflow-auto">
        {/* Header */}
        <div className="space-y-2">
          <h1 className="text-xl font-semibold">Distribution</h1>
          <p className="text-sm text-muted-foreground">
            Sélectionnez les matériels à inclure dans l'ordre de sortie.
          </p>
        </div>

        {isLoadingMaterials && (
          <div className="p-8 text-center">
            <div className="flex items-center justify-center mb-4">
              <Package className="h-8 w-8 text-primary mx-auto mb-3 animate-spin" />
            </div>
            <p className="text-sm text-muted-foreground">
              Chargement du stock réel depuis la base…
            </p>
          </div>
        )}
        {isInitialError && !isLoadingMaterials && (
          <div className="p-8 text-center">
            <div className="flex items-center justify-center mb-4">
              <AlertTriangle className="h-8 w-8 text-destructive mx-auto mb-3" />
            </div>
            <p className="text-sm text-muted-foreground">
              Impossible de charger le stock
            </p>
            <p className="text-xs text-muted-foreground mb-4">
              Le serveur est injoignable ou a répondu par une erreur. Aucune
              donnée fictive n'est affichée à la place du stock réel.
            </p>
            <Button onClick={() => void refreshMaterials()} className="gap-2">
              <RefreshCw className="h-4 w-4" />
              Réessayer
            </Button>
          </div>
        )}

        {/* Main Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="inventory" className="flex items-center gap-2">
              <Package className="h-4 w-4" />
              Inventaire Stock
            </TabsTrigger>
            <TabsTrigger value="requests" className="flex items-center gap-2">
              <ClipboardList className="h-4 w-4" />
              Demandes de Distribution
            </TabsTrigger>
            <TabsTrigger value="ordres" className="flex items-center gap-2">
              <Truck className="h-4 w-4" />
              Ordres de sortie
              {userRole === "depositaire" && ordresASigner > 0 && (
                <span
                  className="ml-1 inline-flex min-w-5 items-center justify-center rounded-full border border-current px-1.5 py-0.5 text-xs font-semibold text-current"
                  title={`${ordresASigner} ordre(s) de sortie en attente de votre signature`}
                  aria-label={`${ordresASigner} ordre(s) de sortie en attente de votre signature`}
                >
                  {ordresASigner}
                </span>
              )}
            </TabsTrigger>
          </TabsList>

          {/* Inventory Tab */}
          <TabsContent value="inventory" className="space-y-4">
            <InventaireDistribution
              materials={materials}
              isRefreshing={isRefreshing}
              messageErreur={messageErreur}
              derniereSync={derniereSync}
              onRefresh={() => void refreshMaterials()}
              onAjouter={(material) => {
                setSelectedMaterialForNouvelOrdre(material);
                setShowNouvelOrdre(true);
                // Bascule vers l'onglet « Demandes de distribution » où se trouve le formulaire
                setActiveTab("requests");
                toast.info("Ajout à l'ordre de sortie", {
                  description: `${material.designation} a été pré-rempli dans le formulaire de l'onglet « Demandes de distribution ».`,
                });
              }}
              onDetails={setMaterialDetails}
            />
          </TabsContent>

          {/* Requests Tab — Demandes de distribution */}
          <TabsContent value="requests" className="space-y-6">
            {/* Formulaire de création d'ordre de sortie : réservé au dépositaire. */}
            {userRole === "depositaire" && (
              <NouvelOrdreSortie
                onSuccess={handleNouvelOrdreSuccess}
                onError={handleNouvelOrdreError}
                userRole={userRole ?? ''}
                initialMaterial={selectedMaterialForNouvelOrdre}
                initialDemande={demandeAPreRemplir}
                onDemandePreRemplie={() => setDemandeAPreRemplir(null)}
              />
            )}

            {/* Demandes lues dans la BASE (aucune liste locale) :
                - Dépositaire : la liste des demandes de distribution s'affiche ici,
                  et « Créer l'ordre de sortie » préremplit le formulaire ci-dessus
                  (direction, lignes et pièce justificative issus de la demande) ;
                - Autres rôles (admin, comptable) : consultation, sans décision. */}
            <DecisionRequests
              onCreerOrdreSortie={
                userRole === "depositaire"
                  ? (demande) => setDemandeAPreRemplir(demande)
                  : undefined
              }
            />
          </TabsContent>

          {/* Ordres de sortie Tab */}
          <TabsContent value="ordres" className="space-y-6">
            {/* Divider — affiché uniquement quand il y a un résultat à montrer. */}
            {showNouvelOrdre || nouvelOrdreReference || nouvelOrdreError ? (
              <div className="border-t border-border/50 my-6"></div>
            ) : null}

            {/* Success message */}
            {nouvelOrdreReference && (
              <Card className="mb-4">
                <CardHeader>
                  <CardTitle className="text-base font-medium flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-green-600" />
                    Succès
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="font-medium">
                    Ordre de sortie créé avec succès !
                  </p>
                  <p className="text-sm">
                    Référence : <code className="bg-muted px-2 py-0.5 rounded">{nouvelOrdreReference}</code>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    En attente des 3 signatures : le stock baissera à la validation finale
                  </p>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setNouvelOrdreReference(null);
                      refreshMaterials(); // Refresh stock to show updated quantities
                    }}
                    size="sm"
                  >
                    Fermer
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Error message */}
            {nouvelOrdreError && (
              <Card className="mb-4">
                <CardHeader>
                  <CardTitle className="text-base font-medium flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-destructive" />
                    Erreur
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  <p className="text-destructif">{nouvelOrdreError}</p>
                  <Button
                    variant="outline"
                    onClick={() => setNouvelOrdreError(null)}
                    size="sm"
                  >
                    Fermer
                  </Button>
                </CardContent>
              </Card>
            )}

            {/* Liste des ordres de sortie existentes */}
            <ListeOrdresSortie filtreStatut={filtreSorties} />
          </TabsContent>
        </Tabs>

        {/* Fiche détaillée : champs de la fiche matériel lus en base. */}
        <Dialog
          open={materialDetails !== null}
          onOpenChange={(open) => {
            if (!open) setMaterialDetails(null);
          }}
        >
          <DialogContent className="sm:max-w-lg">
            {materialDetails && (
              <>
                <DialogHeader>
                  <DialogTitle>Détails du matériel</DialogTitle>
                  <DialogDescription>
                    {materialDetails.designation}
                  </DialogDescription>
                </DialogHeader>

                <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
                  {materialDetails.photos?.[0] ||
                  materialDetails.photoDeLigne ? (
                    <img
                      src={
                        materialDetails.photos?.[0] ||
                        materialDetails.photoDeLigne
                      }
                      alt={materialDetails.designation}
                      className="h-20 w-20 rounded-lg object-cover"
                    />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-lg bg-muted">
                      <Package className="h-8 w-8 text-muted-foreground" />
                    </div>
                  )}

                  <dl className="grid flex-1 grid-cols-1 gap-3 text-sm sm:grid-cols-2">
                    <div>
                      <dt className="text-muted-foreground">Catégorie</dt>
                      <dd>{materialDetails.categorie || "—"}</dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Nomenclature</dt>
                      <dd className="font-mono">
                        {materialDetails.nomenclature || "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Statut</dt>
                      <dd>
                        {LIBELLES_STATUT_STOCK[
                          materialDetails.statut ?? ""
                        ] ??
                          materialDetails.statut ??
                          "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">
                        Quantité en stock
                      </dt>
                      <dd className="font-mono">
                        {materialDetails.quantiteStock ?? 0}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">
                        Valeur unitaire
                      </dt>
                      <dd className="font-mono">
                        {materialDetails.valeurUnitaire != null
                          ? `${materialDetails.valeurUnitaire.toLocaleString(
                              "fr-FR"
                            )} FCFA`
                          : "Non renseignée"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">
                        Valeur du stock
                      </dt>
                      <dd className="font-mono">
                        {materialDetails.valeurUnitaire != null
                          ? `${(
                              (materialDetails.quantiteStock ?? 0) *
                              materialDetails.valeurUnitaire
                            ).toLocaleString("fr-FR")} FCFA`
                          : "—"}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-muted-foreground">Référence fiche</dt>
                      <dd className="font-mono break-all">
                        {materialDetails.documentId}
                      </dd>
                    </div>
                    {materialDetails.dateCreation && (
                      <div>
                        <dt className="text-muted-foreground">Créée le</dt>
                        <dd>
                          {new Date(
                            materialDetails.dateCreation
                          ).toLocaleDateString("fr-FR")}
                        </dd>
                      </div>
                    )}
                  </dl>
                </div>

                <div className="flex justify-end">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setMaterialDetails(null)}
                  >
                    Fermer
                  </Button>
                </div>
              </>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}