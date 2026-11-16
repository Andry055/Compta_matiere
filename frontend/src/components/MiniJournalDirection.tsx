import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./ui/card";
import {
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
} from "./ui/table";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "./ui/tabs";
import { toast } from "sonner";
import {
  BookOpen,
  List,
  AlertTriangle,
  Eye,
} from "lucide-react";

import {
  fetchAllSortiesOrThrow,
  fetchEntreesDetail,
  fetchTransferts,
  fetchDirections,
} from "../lib/api";
import {
  sortiesPerimetre,
  entreesPerimetre,
  splitDepartement,
  getStatutEntreeAffiche,
  statutEntreeBadge,
} from "../lib/movements";
import { estRemise } from "../lib/remiseSortie";
import {
  getStatutTransfertAffiche,
  libellesDirectionUtilisateur,
  libelleDeDirection,
  statutTransfertBadge,
} from "../lib/transferts";
import {
  arriveesParDemande,
  arriveesParTransfert,
  retirerMateriauxTransferes,
} from "../lib/arriveesDirection";
import { LigneSortie, transfertEnSortie } from "../lib/sortiesDirection";
import {
  MovementDetailModal,
  MouvementDetailTab,
} from "./MovementDetailModal";
import { TransfertDetailModal } from "./TransfertDetailModal";
import type { User } from "../App";
import type { SortieRecord, EntreeRecord } from "../lib/movements";
import type { TransfertRecord } from "../lib/transferts";

interface MiniJournalDirectionProps {
  user: User;
}

/** Formate un montant entier avec des séparateurs de milliers (espaces). */
function formaterEntier(n: number): string {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

function formaterMontant(valeur: number | undefined | null): string {
  if (valeur == null) return "—";
  return formaterEntier(valeur) + " Ar";
}

/** Quantité totale d'une sortie (somme des lignes, ou champ quantite si pas de lignes). */
function quantiteSortie(s: SortieRecord): number {
  if (!s.lignes || s.lignes.length === 0) return s.quantite;
  return s.lignes.reduce((acc, l) => acc + Number(l.quantite || 0), 0);
}

/** Montant total d'une sortie (somme des lignes). */
function montantSortie(s: SortieRecord): number {
  if (!s.lignes || s.lignes.length === 0) return 0;
  return s.lignes.reduce((acc, l) => acc + Number(l.montant || 0), 0);
}

/** Quantité totale d'une arrivée (somme des lignes, ou champ quantite). */
function quantiteEntree(e: EntreeRecord): number {
  if (!e.lignes || e.lignes.length === 0) return e.quantite;
  return e.lignes.reduce((acc, l) => acc + Number(l.quantite || 0), 0);
}

/** Montant total d'une arrivée : total serveur, sinon somme des lignes. */
function montantEntree(e: EntreeRecord): number {
  if (e.total != null) return e.total;
  if (!e.lignes || e.lignes.length === 0) return 0;
  return e.lignes.reduce((acc, l) => acc + Number(l.montant || 0), 0);
}

export function MiniJournalDirection({ user }: MiniJournalDirectionProps) {
  const [sorties, setSorties] = useState<LigneSortie[]>([]);
  const [entrees, setEntrees] = useState<EntreeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Détail d'une ligne du registre : le MÊME écran que la page Sorties (ordre
  // de sortie) ou le détail du transfert quand la ligne en provient.
  const [selected, setSelected] = useState<LigneSortie | null>(null);
  const [detailTab, setDetailTab] = useState<MouvementDetailTab>("details");
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedTransfert, setSelectedTransfert] =
    useState<TransfertRecord | null>(null);
  const [transfertOpen, setTransfertOpen] = useState(false);

  useEffect(() => {
    let annule = false;
    async function charger() {
      try {
        setLoading(true);
        setError(null);

        // Les deux registres sont lus EN PARALLÈLE depuis la base Strapi :
        // - arrivées de matériel  -> /api/entrees (module « Arrivée Matériel »)
        // - sorties remises       -> /api/sorties (remises au dépositaire)
        const [sortiesChargees, resultatEntrees, transfertsCharges, directions] =
          await Promise.all([
            fetchAllSortiesOrThrow().catch(() => null),
            fetchEntreesDetail(),
            fetchTransferts().catch(() => []),
            // Référentiel des directions : permet de rapprocher l'abréviation du
            // département (« DRH - … ») du nom porté par les transferts
            // (« Direction des Ressources Humaines »).
            fetchDirections().catch(() => []),
          ]);
        if (annule) return;

        const perimetre = {
          role: user.role,
          name: user.name,
          department: user.department,
        };

        const sortiesDirection = sortiesChargees
          ? sortiesPerimetre(sortiesChargees, perimetre)
          : null;
        const sortiesBase = sortiesDirection
          ? sortiesDirection.filter(estRemise)
          : null;
        const entreesBase = resultatEntrees.ok
          ? entreesPerimetre(resultatEntrees.entrees, perimetre)
          : null;
        // Arrivées par DEMANDE validée : sortie signée 3/3 puis remise au
        // demandeur. Calcul partagé avec la page Réceptions (même règle,
        // même périmètre par direction).
        const contexteArrivees = {
          department: user.department || "",
          directions: directions || [],
        };
        const demandesValidees: EntreeRecord[] =
          user.role === "demandeur"
            ? arriveesParDemande(sortiesDirection || [], contexteArrivees)
            : [];

        // Transferts : arrivée (destination = ma direction) -> entrée ;
        // départ (origine = ma direction) -> sortie. Le périmètre est calculé
        // sur la direction du compte, y compris quand le département porte
        // l'abréviation et le transfert le nom complet.
        const libellesDirection = libellesDirectionUtilisateur(
          user.department || "",
          directions || []
        );
        const transfertsValides = (transfertsCharges || []).filter(
          (t) => getStatutTransfertAffiche(t) === "Validée"
        );
        const transfertsArrivees: EntreeRecord[] = arriveesParTransfert(
          transfertsValides,
          contexteArrivees
        );
        // Même composition que la page Sorties : la ligne garde le transfert
        // d'origine pour ouvrir son détail propre (signatures, PDF).
        const transfertsSorties: LigneSortie[] = transfertsValides
          .filter((t) => libelleDeDirection(t.direction, libellesDirection))
          .map(transfertEnSortie);

        // Demandeur : l'onglet Sorties ne montre QUE les transferts validés
        // partant de sa direction (même règle que la page Sorties), jamais les
        // sorties de stock remises ni celles d'une autre direction.
        const sortiesPerimetreRemises =
          user.role === "demandeur"
            ? transfertsSorties
            : sortiesBase === null
              ? null
              : [...sortiesBase, ...transfertsSorties];
        const arriveesComposees = [
          ...(entreesBase || []),
          ...transfertsArrivees,
          ...demandesValidees,
        ];
        // Un matériel déjà transféré (transfert validé partant de la
        // direction) n'est plus une arrivée de cette direction.
        const entreesPerimetreDirection =
          entreesBase === null
            ? null
            : user.role === "demandeur"
              ? retirerMateriauxTransferes(
                  arriveesComposees,
                  transfertsValides,
                  contexteArrivees
                )
              : arriveesComposees;

        // Aucune des deux sources n'a répondu : le registre ne peut pas être
        // affiché du tout, on remonte l'erreur (avec bouton « Réessayer »).
        if (sortiesPerimetreRemises === null && entreesPerimetreDirection === null) {
          throw new Error(
            "Le serveur est injoignable : impossible de charger le mini-journal."
          );
        }

        setSorties(sortiesPerimetreRemises ?? []);
        setEntrees(entreesPerimetreDirection ?? []);

        // Une seule source indisponible : on affiche l'autre et on prévient.
        if (sortiesPerimetreRemises === null || entreesPerimetreDirection === null) {
          toast.warning("Une partie du mini-journal n'a pas pu être chargée.");
        }
      } catch (e) {
        if (!annule) {
          setError(e instanceof Error ? e.message : "Erreur inconnue");
          toast.error("Impossible de charger le mini-journal");
        }
      } finally {
        if (!annule) setLoading(false);
      }
    }
    charger();
    return () => { annule = true; };
  }, [user.role, user.name, user.department]);

  const { direction: directionUtilisateur } = splitDepartement(user.department || "");

  if (loading) {
    return (
      <Card className="w-full">
        <CardContent className="p-8 text-center">
          <List className="mx-auto h-8 w-8 text-muted-foreground animate-spin" />
          <p className="mt-2 text-sm text-muted-foreground">
            Chargement du mini-journal…
          </p>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card className="w-full">
        <CardContent className="p-8 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-destructive" />
          <h3 className="mt-2 text-sm font-medium">{error}</h3>
          <Button onClick={() => window.location.reload()} className="mt-4">
            Réessayer
          </Button>
        </CardContent>
      </Card>
    );
  }

  const isDemandeur = user.role === "demandeur";
  const totalSorties = sorties.reduce((acc, s) => acc + montantSortie(s), 0);
  const totalArrivees = entrees.reduce((acc, e) => acc + montantEntree(e), 0);
  const canExport = user.role !== "demandeur";

  /** Ouvre le détail de la ligne : transfert ou ordre de sortie. */
  const openDetail = (ligne: LigneSortie, tab: MouvementDetailTab = "details") => {
    if (ligne.transfert) {
      setSelectedTransfert(ligne.transfert);
      setTransfertOpen(true);
      return;
    }
    setSelected(ligne);
    setDetailTab(tab);
    setModalOpen(true);
  };

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>
          <BookOpen className="mr-2 h-4 w-4" />
          Mini-journal — {directionUtilisateur}
        </CardTitle>
        <CardDescription>
          {isDemandeur
            ? "Registre des arrivées de matériel et des transferts validés de votre direction"
            : "Registre des arrivées de matériel et des sorties remises de votre direction"}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="arrivees">
          <TabsList>
            <TabsTrigger value="arrivees">
              Entrants ({entrees.length})
            </TabsTrigger>
            <TabsTrigger value="sorties">
              {isDemandeur
                ? `Sortants (${sorties.length})`
                : `Sorties (${sorties.length})`}
            </TabsTrigger>
          </TabsList>

          {/* ── Arrivées de matériel (base Strapi / Entrées) ─────────────── */}
          <TabsContent value="arrivees">
            {entrees.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Aucune arrivée de matériel enregistrée pour votre direction.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableCaption>
                    {entrees.length} arrivée{entrees.length > 1 ? "s" : ""} —
                    total : {formaterMontant(totalArrivees)}
                  </TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Référence</TableHead>
                      <TableHead>Date entrée</TableHead>
                      <TableHead>Fournisseur</TableHead>
                      <TableHead>Matériel</TableHead>
                      <TableHead className="text-right">Qté</TableHead>
                      <TableHead className="text-right">Montant</TableHead>
                      <TableHead>Statut</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {entrees.map((e) => {
                      const statut = getStatutEntreeAffiche(e);
                      const montant = montantEntree(e);
                      return (
                        <TableRow key={e.id}>
                          <TableCell>{e.reference}</TableCell>
                          <TableCell>{e.dateEntree}</TableCell>
                          <TableCell>{e.fournisseur || "—"}</TableCell>
                          <TableCell>
                            {e.lignes && e.lignes.length > 0 ? (
                              <ul className="space-y-1">
                                {e.lignes.map((ligne, index) => (
                                  <li
                                    key={
                                      ligne.documentId ||
                                      `${ligne.designation}-${index}`
                                    }
                                    className="flex flex-wrap justify-between gap-x-4"
                                  >
                                    <span>{ligne.designation}</span>
                                    <span className="text-muted-foreground">
                                      {ligne.quantite} {ligne.unite || "unité"}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            ) : (
                              e.materiel
                            )}
                          </TableCell>
                          <TableCell className="text-right">
                            {quantiteEntree(e)}
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {montant > 0 ? formaterMontant(montant) : "—"}
                          </TableCell>
                          <TableCell>
                            <Badge className={statutEntreeBadge(statut)}>
                              {statut}
                            </Badge>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell
                        colSpan={5}
                        className="font-medium text-right"
                      >
                        Total général : {formaterMontant(totalArrivees)}
                      </TableCell>
                      <TableCell />
                      <TableCell />
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
            )}
          </TabsContent>

          {/* ── Sorties remises (base Strapi / Sorties) ──────────────────── */}
          <TabsContent value="sorties">
            {isDemandeur ? (
              sorties.length === 0 ? (
                <p className="p-8 text-center text-sm text-muted-foreground">
                  Aucun transfert validé ne part de votre direction.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableCaption>
                      {sorties.length} transfert{sorties.length > 1 ? "s" : ""}{" "}
                      validé{sorties.length > 1 ? "s" : ""} partant de votre
                      direction
                    </TableCaption>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Référence</TableHead>
                        <TableHead>Date transfert</TableHead>
                        <TableHead>Direction d'origine</TableHead>
                        <TableHead>Direction destinataire</TableHead>
                        <TableHead>Matériel</TableHead>
                        <TableHead className="text-right">Qté</TableHead>
                        <TableHead>Statut</TableHead>
                        <TableHead className="w-12" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {sorties.map((s) => (
                        <TableRow key={s.documentId || s.id}>
                          <TableCell>{s.reference}</TableCell>
                          <TableCell>{s.dateSortie}</TableCell>
                          <TableCell>{s.direction}</TableCell>
                          <TableCell>{s.beneficiaire || "—"}</TableCell>
                          <TableCell>{s.materiel}</TableCell>
                          <TableCell className="text-right">
                            {quantiteSortie(s)}
                          </TableCell>
                          <TableCell>
                            <Badge className={statutTransfertBadge(s.statut)}>
                              {s.statut}
                            </Badge>
                          </TableCell>
                          <TableCell>
                            <button
                              title="Voir détails"
                              onClick={() => openDetail(s)}
                              className="p-1.5 rounded text-primary hover:bg-primary/10 transition-colors"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              )
            ) : sorties.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Aucun matériel remis pour votre direction pour le moment.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableCaption>
                    {sorties.length} sortie{sorties.length > 1 ? "s" : ""} —
                    total : {formaterMontant(totalSorties)}
                  </TableCaption>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Référence</TableHead>
                      <TableHead>Date sortie</TableHead>
                      <TableHead>Date remise</TableHead>
                      <TableHead>Détenteur</TableHead>
                      <TableHead>Fonction</TableHead>
                      <TableHead>Matériel</TableHead>
                      <TableHead className="text-right">Qté</TableHead>
                      <TableHead>État</TableHead>
                      <TableHead className="text-right">Valeur un.</TableHead>
                      <TableHead className="text-right">Montant</TableHead>
                      <TableHead>N° logistique</TableHead>
                      <TableHead className="w-12" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {sorties.map((s) => {
                      const premiereLigne = s.lignes?.[0];
                      return (
                        <TableRow key={s.documentId || s.id}>
                          <TableCell>{s.reference}</TableCell>
                          <TableCell>{s.dateSortie}</TableCell>
                          <TableCell>{s.dateRemise || "—"}</TableCell>
                          <TableCell>{s.detenteurNom || "—"}</TableCell>
                          <TableCell>{s.detenteurFonction || "—"}</TableCell>
                          <TableCell>
                            {premiereLigne?.designation || s.materiel}
                            {s.lignes && s.lignes.length > 1
                              ? ` (+${s.lignes.length - 1})`
                              : ""}
                          </TableCell>
                          <TableCell className="text-right">
                            {quantiteSortie(s)}
                          </TableCell>
                          <TableCell>
                            <Badge variant="secondary">
                              {premiereLigne?.etat || "—"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            {premiereLigne?.valeurUnitaire != null
                              ? formaterMontant(premiereLigne.valeurUnitaire)
                              : "—"}
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {montantSortie(s) > 0
                              ? formaterMontant(montantSortie(s))
                              : "—"}
                          </TableCell>
                          <TableCell>
                            {premiereLigne?.numeroLogistique || "—"}
                          </TableCell>
                          <TableCell>
                            <button
                              title="Voir détails"
                              onClick={() => openDetail(s)}
                              className="p-1.5 rounded text-primary hover:bg-primary/10 transition-colors"
                            >
                              <Eye className="h-4 w-4" />
                            </button>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableCell
                        colSpan={9}
                        className="font-medium text-right"
                      >
                        Total général : {formaterMontant(totalSorties)}
                      </TableCell>
                      <TableCell />
                      <TableCell />
                      <TableCell />
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>

      {/* Détail d'un transfert de la direction (même écran que la page Sorties) */}
      <TransfertDetailModal
        open={transfertOpen}
        transfert={selectedTransfert}
        user={user}
        onClose={() => setTransfertOpen(false)}
      />

      {/* Détail d'un ordre de sortie (même écran que la page Sorties) */}
      <MovementDetailModal
        open={modalOpen}
        type="sortie"
        sortie={selected}
        initialTab={detailTab}
        canExport={canExport}
        onClose={() => setModalOpen(false)}
      />
    </Card>
  );
}

/**
 * LIMITATION CONNUE (documentée) :
 *
 * Le backend `/api/sorties` filtre le demandeur à ses seules sorties
 * (`demande.demandeur == user.documentId`, voir
 * backend/src/api/sortie/controllers/sortie.js). Le demandeur de direction ne
 * verra donc que ses propres sorties effectuées dans l'onglet « Sorties », pas
 * l'intégralité des sorties de sa direction, tant qu'un filtre côté serveur par
 * direction n'est pas ajouté.
 *
 * L'onglet « Arrivées » lit `/api/entrees` : le serveur restreint déjà le
 * demandeur aux entrées de sa direction (entree controller), et le filtre de
 * périmètre client (entreesPerimetre) ajoute la même garantie.
 */
