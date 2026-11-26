import React, { useEffect, useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger
} from "@/components/ui/tabs";
import {
  Button
} from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  CheckCircle,
  RefreshCw,
  Truck,
  User,
  FileSpreadsheet,
  FileDown,
  FolderOpen,
  ExternalLink,
  Paperclip
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { useSortiesLive } from "@/lib/useSortiesLive";
import {
  fetchSessionRole,
  uploadPiecesJointesSortie,
  SortieRecord
} from "@/lib/api";
import type { PieceJointeSortie } from "@/lib/movements";
import { mapStrapiUser } from "@/lib/session";
import { preparerSortie } from "@/lib/api";
import { estAPreparerPourMagasinier, ordresAAutoriser } from "@/lib/sortieControle";
import { estARemettre } from "@/lib/remiseSortie";
import {
  genererExcelSortiesDistribution,
  genererPdfSortiesDistribution,
} from "@/lib/sortiesDistributionDocuments";
import { toast } from "sonner";
import { DepositaireOrdreSortie } from "./DepositaireOrdreSortie";
import { RemiseOrdreSortie } from "./RemiseOrdreSortie";

/** Taille lisible d'une pièce jointe (« 240 Ko »), sans dépendance. */
function formatTaille(octets?: number): string {
  if (!octets || octets <= 0) return "";
  if (octets < 1024) return `${octets} o`;
  if (octets < 1024 * 1024) return `${Math.round(octets / 1024)} Ko`;
  return `${(octets / (1024 * 1024)).toFixed(1)} Mo`;
}

interface ListeOrdresSortieProps {
  /** Fonction appelée lorsqu'une sortie est sélectionnée (optionnel) */
  onSortieSelect?: (reference: string) => void;
  /** Fonction appelée lorsqu'un dépositaire signe une sortie (optionnel) */
  onDepositaireSign?: (sortie: SortieRecord) => void;
  /** Filtre actif ou imposé (ex: "en_preparation" ou versionné { statut: "en_preparation", version: 1 }) */
  filtreStatut?: string | { statut: string; version: number };
}

export function ListeOrdresSortie({
  onSortieSelect,
  filtreStatut,
}: ListeOrdresSortieProps) {
  const [userRole, setUserRole] = useState<string | null>(null);
  const [isLoadingRole, setIsLoadingRole] = useState<boolean>(true);
  const statutInitial = typeof filtreStatut === "object" ? filtreStatut?.statut : filtreStatut;
  const [activeTab, setActiveTab] = useState<string>(statutInitial || "toutes");
  // Remise du matériel au détenteur (dépôtaire comptable uniquement).
  const [remiseOuverte, setRemiseOuverte] = useState<string | null>(null);
  // Ordre dont la remise vient d'être enregistrée : il quitte l'onglet
  // « À remettre » au rafraîchissement, mais sa carte reste affichée le temps
  // que l'utilisateur imprime le bon signé.
  const [remiseRecemmentEnregistree, setRemiseRecemmentEnregistree] =
    useState<SortieRecord | null>(null);
  const [exportEnCours, setExportEnCours] = useState<"excel" | "pdf" | null>(null);
  // Dossier de l'ordre : pièces jointes consultables/téléchargeables (PDF,
  // images). Le dépositaire peut en ajouter après la création.
  const [dossierOuvert, setDossierOuvert] = useState<SortieRecord | null>(null);
  const [envoiPieces, setEnvoiPieces] = useState(false);
  useEffect(() => {
    if (filtreStatut) {
      const nouveauStatut = typeof filtreStatut === "object" ? filtreStatut.statut : filtreStatut;
      if (nouveauStatut) {
        setActiveTab(nouveauStatut);
      }
    }
  }, [filtreStatut]);

  useEffect(() => {
    const loadUserRole = async () => {
      setIsLoadingRole(true);
      try {
        const user = await fetchSessionRole();
        const userRoleFromUser = mapStrapiUser(user)?.role ?? null;
        setUserRole(userRoleFromUser);
        // If no filtreStatut is provided, set the default tab based on the user role
        if (!filtreStatut) {
          const defaultTab = userRoleFromUser === "magasinier" ? "a_preparer" : "toutes";
          setActiveTab(defaultTab);
        }
      } catch (error) {
        console.error("Failed to fetch user role:", error);
        setUserRole(null);
      } finally {
        setIsLoadingRole(false);
      }
    };

    loadUserRole();
  }, [filtreStatut]);

  const {
    sorties: sortiesLive,
    isLoading,
    isInitialError,
    isRefreshing,
    messageErreur,
    totalEnPreparation,
    refresh
  } = useSortiesLive();
  // Badge « À préparer (n) » : TOTAL SERVEUR FILTRÉ (statut = en_preparation,
  // magasinier_signed = false, requête pageSize=1 + withCount=true), transmis
  // par le store partagé. Aucun intervalle local, aucun recalcul client : la
  // carte ne déclenche donc que le sondage partagé, pas une requête de plus.
  const magasinerAPreparedCount = totalEnPreparation ?? 0;
  const isLoadingCount = totalEnPreparation === null;

  const ajouterPiecesJointes = async (fichiers: File[]) => {
    if (!dossierOuvert || fichiers.length === 0) return;
    if (!dossierOuvert.idNumerique) {
      toast.error("Impossible d'identifier l'ordre côté serveur.");
      return;
    }
    setEnvoiPieces(true);
    try {
      const ajoutees: PieceJointeSortie[] = await uploadPiecesJointesSortie(
        dossierOuvert.idNumerique,
        fichiers
      );
      setDossierOuvert((precedent) =>
        precedent
          ? {
              ...precedent,
              piecesJointes: [...(precedent.piecesJointes ?? []), ...ajoutees],
            }
          : precedent
      );
      toast.success(`${ajoutees.length} pièce(s) jointe(s) ajoutée(s)`);
      void refresh();
    } catch (error) {
      console.error("Erreur lors de l'envoi des pièces jointes :", error);
      toast.error("Impossible d'envoyer les pièces jointes.");
    } finally {
      setEnvoiPieces(false);
    }
  };

  const exporter = async (format: "excel" | "pdf") => {
    setExportEnCours(format);
    try {
      if (format === "excel") {
        await genererExcelSortiesDistribution(sortiesFiltrees);
      } else {
        genererPdfSortiesDistribution(sortiesFiltrees);
      }
      toast.success(`Export ${format.toUpperCase()} généré`, {
        description: `${sortiesFiltrees.length} ordre(s) affiché(s) exporté(s).`,
      });
    } catch (error) {
      console.error(`Erreur lors de l'export ${format.toUpperCase()} des sorties`, error);
      toast.error(`Impossible de générer l'export ${format.toUpperCase()}.`);
    } finally {
      setExportEnCours(null);
    }
  };

  // Carte épinglée : l'ordre vient d'être remis, il a quitté « À remettre »
  // au rafraîchissement — on le garde affiché pour imprimer le bon signé.
  const carteRemisePincee =
    activeTab === "a_remettre" &&
    remiseRecemmentEnregistree &&
    !sortiesLive.some((sortie) => sortie.id === remiseRecemmentEnregistree.id)
      ? remiseRecemmentEnregistree
      : null;

  const sortiesFiltrees = sortiesLive.filter((sortie) => {
    // Magasinier : fonction pure (en_preparation ET signature 1 absente).
    // Jamais de test sur le statut « Demandée ».
    if (userRole === "magasinier") {
      return estAPreparerPourMagasinier(sortie);
    }

    switch (activeTab) {
      case "toutes":
        return true;
      case "demandees":
        return sortie.statut === "Demandée";
      case "en_preparation":
        return sortie.statut === "En préparation";
      case "validees":
        return sortie.statut === "Validée";
      case "a_remettre":
        // Remise du matériel : réservée au DÉPOSITAIRE COMPTABLE. Aucun autre
        // rôle ne voit cette action.
        return userRole === "depositaire" && estARemettre(sortie);
      case "a_autoriser":
        // Logistique : règle pure partagée (sig. 1 + 2 posées, 3e absente).
        return userRole === "logistique" && ordresAAutoriser([sortie]).length === 1;
      case "en_preparation_chez_autres":
        return userRole === "logistique" && sortie.statut === "En préparation";
      default:
        return false;
    }
  });

  const sortiesDemandeesEnAttente = sortiesLive.filter(
    (sortie) => sortie.statut === "Demandée"
  );
  const sortiesASignerParDepositaire = sortiesLive.filter(
    (sortie) =>
      sortie.statut === "En préparation" &&
      sortie.magasinier_signed === true &&
      sortie.depositaire_signed !== true
  );
  const sortiesAremettre = sortiesLive.filter(estARemettre);
  const actionsDepositaireEnAttente =
    sortiesDemandeesEnAttente.length +
    sortiesASignerParDepositaire.length +
    sortiesAremettre.length;

  const badgeActionEnAttente = (nombre: number) =>
    nombre > 0 ? (
      <span
        className="ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-current px-1.5 text-[11px] font-semibold leading-none text-current"
        aria-label={`${nombre} action${nombre === 1 ? "" : "s"} en attente`}
      >
        {nombre}
      </span>
    ) : null;

  if (isLoadingRole) {
    return <div className="text-center py-8">Chargement des permissions...</div>;
  }

  if (userRole === null) {
    return <div className="text-center py-8">Impossible de déterminer votre rôle</div>;
  }

  const allowedRoles = ["depositaire", "magasinier", "logistique", "comptable"];
  if (!allowedRoles.includes(userRole)) {
    return (
      <Card className="w-full">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Liste des ordres de sortie</CardTitle>
        </CardHeader>
        <CardContent className="text-center py-8">
          <p className="text-destructive">
            Accès refusé : vous n'avez pas la permission de voir les ordres de sortie
          </p>
        </CardContent>
      </Card>
    );
  }

  if (isLoading || isInitialError) {
    return (
      <Card className="w-full">
        <CardHeader className="pb-2">
          <CardTitle className="text-base font-medium">Liste des ordres de sortie</CardTitle>
        </CardHeader>
        <CardContent className="flex min-h-[200px] items-center justify-center">
          <button className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-muted-foreground animate-spin" />
            <span className="text-sm">
              {isLoadingRole ? "Chargement des permissions..." :
               isInitialError ? "Erreur de chargement" :
               "Chargement des ordres de sortie..."}
            </span>
          </button>
          {isInitialError && messageErreur && (
            <div className="mt-2 text-sm text-destructive">
              {messageErreur}
            </div>
          )}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="w-full">
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base font-medium">Liste des ordres de sortie</CardTitle>
          <div className="flex flex-wrap items-center gap-2">
            {userRole === "depositaire" && (
              <>
                <Button
                  variant="outline"
                  onClick={() => void exporter("excel")}
                  size="sm"
                  disabled={exportEnCours !== null || sortiesFiltrees.length === 0}
                >
                  <FileSpreadsheet className="mr-2 h-3 w-3" />
                  {exportEnCours === "excel" ? "Excel…" : "Excel"}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => void exporter("pdf")}
                  size="sm"
                  disabled={exportEnCours !== null || sortiesFiltrees.length === 0}
                >
                  <FileDown className="mr-2 h-3 w-3" />
                  {exportEnCours === "pdf" ? "PDF…" : "PDF"}
                </Button>
              </>
            )}
            <Button
              variant="outline"
              onClick={() => void refresh()}
              size="sm"
              disabled={isRefreshing}
            >
              <RefreshCw className={`mr-2 h-3 w-3${isRefreshing ? " animate-spin" : ""}`} />
              Rafraîchir
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="mb-4">
          <TabsList
            className="w-full rounded-md bg-muted p-1"
            style={{
              display: "flex",
              flexWrap: "wrap",
              height: "auto",
              minHeight: "2.5rem",
              gap: "0.25rem",
              marginBottom: "1rem",
            }}
          >
            {userRole === "magasinier" && (
              <>
                <TabsTrigger
                  value="a_preparer"
                  className="flex items-center justify-center px-3 py-2"
                  style={{ flex: "1 1 auto", minWidth: "120px" }}
                >
                  À préparer ({magasinerAPreparedCount})
                  {isLoadingCount && <span className="animate-pulse">…</span>}
                </TabsTrigger>
              </>
            )}
            {userRole !== "magasinier" && (
              <>
                <TabsTrigger
                  value="toutes"
                  className="flex items-center justify-center px-3 py-2"
                  style={{ flex: "1 1 auto", minWidth: "120px" }}
                >
                  <Truck className="h-3 w-3 mr-2" /> Toutes
                  {userRole === "depositaire" &&
                    badgeActionEnAttente(actionsDepositaireEnAttente)}
                </TabsTrigger>
                <TabsTrigger
                  value="demandees"
                  className="flex items-center justify-center px-3 py-2"
                  style={{ flex: "1 1 auto", minWidth: "120px" }}
                >
                  <User className="h-3 w-3 mr-2" /> Demandées
                  {userRole === "depositaire" &&
                    badgeActionEnAttente(sortiesDemandeesEnAttente.length)}
                </TabsTrigger>
                <TabsTrigger
                  value="en_preparation"
                  className="flex items-center justify-center px-3 py-2"
                  style={{ flex: "1 1 auto", minWidth: "120px" }}
                >
                  <RefreshCw className="h-3 w-3 mr-2" /> En préparation
                  {userRole === "depositaire" &&
                    badgeActionEnAttente(sortiesASignerParDepositaire.length)}
                </TabsTrigger>
                <TabsTrigger
                  value="validees"
                  className="flex items-center justify-center px-3 py-2"
                  style={{ flex: "1 1 auto", minWidth: "120px" }}
                >
                  <CheckCircle className="h-3 w-3 mr-2" /> Validées
                  {userRole === "depositaire" &&
                    badgeActionEnAttente(sortiesAremettre.length)}
                </TabsTrigger>
                {userRole === "depositaire" && (
                  <TabsTrigger
                    value="a_remettre"
                    className="flex items-center justify-center px-3 py-2"
                    style={{ flex: "1 1 auto", minWidth: "120px" }}
                  >
                    <Truck className="h-3 w-3 mr-2" /> À remettre
                    {badgeActionEnAttente(sortiesAremettre.length)}
                  </TabsTrigger>
                )}
                {userRole === "logistique" && (
                  <>
                    <TabsTrigger
                      value="a_autoriser"
                      className="flex items-center justify-center px-3 py-2"
                      style={{ flex: "1 1 auto", minWidth: "120px" }}
                    >
                      <RefreshCw className="h-3 w-3 mr-2" /> À autoriser
                    </TabsTrigger>
                    <TabsTrigger
                      value="en_preparation_chez_autres"
                      className="flex items-center justify-center px-3 py-2"
                      style={{ flex: "1 1 auto", minWidth: "120px" }}
                    >
                      <User className="h-3 w-3 mr-2" /> En préparation chez les autres
                    </TabsTrigger>
                  </>
                )}
              </>
            )}
          </TabsList>
        </Tabs>

        <div className="overflow-y-auto" style={{ maxHeight: "400px", marginTop: "1rem" }}>
          {userRole === "magasinier" && activeTab === "demandees" ? (
            <div className="text-center py-8">
              <p>Interface de vérification pour le magasinier (à implémenter)</p>
            </div>
          ) : sortiesFiltrees.length === 0 && !carteRemisePincee ? (
            <div className="text-center py-8 text-muted-foreground">
              <p>Aucune sortie trouvée pour ce filtre</p>
            </div>
          ) : (
            <div>
              {carteRemisePincee && (
                <Card
                  key={carteRemisePincee.id}
                  className="border border-border mb-3"
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between space-x-4">
                      <h3 className="font-medium">{carteRemisePincee.reference}</h3>
                      <span className="px-2 py-0.5 bg-green-100 text-green-900 text-xs font-medium rounded">
                        Remise enregistrée
                      </span>
                    </div>
                    <RemiseOrdreSortie
                      sortie={carteRemisePincee}
                      onSuccess={() => undefined}
                      onError={(message) => toast.error(message)}
                    />
                  </CardContent>
                </Card>
              )}
              {sortiesFiltrees.map(sortie => (
                <Card
                  key={sortie.id}
                  className="border border-border hover:shadow-md transition-shadow cursor-pointer"
                  onClick={() => onSortieSelect?.(sortie.reference)}
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between space-x-4">
                      <div className="flex-1 min-w-0">
                        <h3 className="font-medium">{sortie.reference}</h3>
                        <p className="text-xs text-muted-foreground">
                          Créé le {new Date(sortie.dateSortie).toLocaleDateString("fr-FR")}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={sortie.statut === "En préparation" ? "px-2 py-0.5 bg-blue-50 text-blue-800 text-xs font-medium rounded"
                          : sortie.statut === "Validée" && userRole === "logistique" ? "px-2 py-0.5 bg-green-50 text-green-800 text-xs font-medium rounded"
                          : sortie.statut === "Validée" ? "px-2 py-0.5 bg-green-50 text-green-800 text-xs font-medium rounded"
                          : sortie.statut === "Sortie effectuée" ? "px-2 py-0.5 bg-green-100 text-green-900 text-xs font-medium rounded"
                          : sortie.statut === "Annulée" ? "px-2 py-0.5 bg-red-50 text-red-800 text-xs font-medium rounded"
                          : "px-2 py-0.5 bg-gray-50 text-gray-800 text-xs font-medium rounded"}>
                          {sortie.statut === "En préparation" ? "En préparation"
                            : sortie.statut === "Validée" && userRole === "logistique" ? "Validée, en attente de remise"
                            : sortie.statut === "Validée" ? "Validée"
                            : sortie.statut === "Sortie effectuée" ? "Effectuée"
                            : sortie.statut === "Annulée" ? "Annulée"
                            : sortie.statut}
                        </span>
                      </div>
                    </div>
                    {/* Détails : Matière et Destination */}
                    <div className="text-xs space-y-1">
                      <div>
                        <span className="text-muted-foreground font-medium">Matière : </span>
                        <span>{sortie.materiel}</span>
                      </div>
                      <div>
                        <span className="text-muted-foreground font-medium">Destination : </span>
                        <span>
                          {[sortie.direction, sortie.serviceDemandeur, sortie.beneficiaire]
                            .filter((part) => Boolean(part) && part !== "—")
                            .join(" ")}
                        </span>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-2">
                      <div className="text-xs text-muted-foreground space-y-1">
                        <div className="font-medium text-foreground mb-1">Progression des signatures :</div>
                        <div className="flex items-center gap-4">
                          <span className="flex items-center gap-1">
                            <span>Magasinier :</span>
                            <span className="font-bold">{sortie.magasinier_signed ? "✓" : "○"}</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <span>Dépositaire :</span>
                            <span className="font-bold">{sortie.depositaire_signed ? "✓" : "○"}</span>
                          </span>
                          <span className="flex items-center gap-1">
                            <span>Logistique :</span>
                            <span className="font-bold">{sortie.logistique_signed ? "✓" : "○"}</span>
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button
                          size="sm"
                          variant="outline"
                          aria-haspopup="dialog"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDossierOuvert(sortie);
                          }}
                        >
                          <FolderOpen className="mr-2 h-3 w-3" />
                          Dossier
                          {(sortie.piecesJointes?.length ?? 0) > 0
                            ? ` (${sortie.piecesJointes!.length})`
                            : ""}
                        </Button>
                        {userRole === "depositaire" && sortie.statut === "En préparation" && (
                          <DepositaireOrdreSortie
                            sortie={sortie}
                            onSuccess={() => void refresh()}
                            onError={() => {
                              void refresh();
                            }}
                          />
                        )}
                        {userRole === "depositaire" &&
                          activeTab === "a_remettre" &&
                          estARemettre(sortie) && (
                            <Button
                              size="sm"
                              variant="outline"
                              data-guide="sortie-remise"
                              onClick={(e) => {
                                e.stopPropagation();
                                setRemiseOuverte(remiseOuverte === sortie.id ? null : sortie.id);
                              }}
                              aria-expanded={remiseOuverte === sortie.id}
                            >
                              Remettre
                            </Button>
                          )}
                      </div>
                    </div>

                    {/* Panneau de remise (dépositaire comptable, onglet « À remettre »). */}
                    {remiseOuverte === sortie.id && (
                      <div onClick={(e) => e.stopPropagation()}>
                        <RemiseOrdreSortie
                          sortie={sortie}
                          onSuccess={(remise) => {
                            setRemiseOuverte(null);
                            setRemiseRecemmentEnregistree(remise);
                            void refresh();
                          }}
                          onError={(message) => toast.error(message)}
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>

        {/* Dossier de l'ordre : pièces jointes consultables et téléchargeables
            (PDF, images). Le dépositaire peut en ajouter après coup. */}
        <Dialog
          open={dossierOuvert !== null}
          onOpenChange={(ouvert) => {
            if (!ouvert) setDossierOuvert(null);
          }}
        >
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Dossier {dossierOuvert?.reference ?? ""}</DialogTitle>
              <DialogDescription>
                Pièces jointes de l'ordre de sortie (PDF, images).
              </DialogDescription>
            </DialogHeader>

            {dossierOuvert && (dossierOuvert.piecesJointes?.length ?? 0) > 0 ? (
              <ul className="space-y-2">
                {dossierOuvert.piecesJointes!.map((piece, index) => (
                  <li
                    key={`${piece.id ?? piece.url}-${index}`}
                    className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">{piece.nom}</p>
                      <p className="text-xs text-muted-foreground">
                        {[formatTaille(piece.taille), piece.mime]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </div>
                    <Button asChild size="sm" variant="outline">
                      <a href={piece.url} target="_blank" rel="noreferrer">
                        <ExternalLink className="mr-2 h-3 w-3" />
                        Ouvrir
                      </a>
                    </Button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">
                Aucune pièce jointe pour cet ordre.
              </p>
            )}

            {userRole === "depositaire" && (
              <div className="space-y-2 border-t border-border pt-3">
                <label
                  htmlFor="ajout-pieces-jointes"
                  className="text-sm font-medium"
                >
                  Ajouter des pièces jointes
                </label>
                <Input
                  id="ajout-pieces-jointes"
                  type="file"
                  multiple
                  accept=".pdf,image/*"
                  disabled={envoiPieces}
                  onChange={(e) => {
                    const fichiers = Array.from(e.target.files ?? []);
                    e.target.value = "";
                    void ajouterPiecesJointes(fichiers);
                  }}
                />
                <p className="flex items-center gap-1 text-xs text-muted-foreground">
                  <Paperclip className="h-3 w-3" />
                  {envoiPieces
                    ? "Envoi en cours…"
                    : "PDF ou images, plusieurs fichiers possibles."}
                </p>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}