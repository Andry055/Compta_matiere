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
} from "lucide-react";

import { fetchAllSortiesOrThrow, fetchEntreesDetail, fetchTransferts } from "../lib/api";
import {
  sortiesPerimetre,
  entreesPerimetre,
  splitDepartement,
  getStatutEntreeAffiche,
  statutEntreeBadge,
} from "../lib/movements";
import { estRemise } from "../lib/remiseSortie";
import {
  directionDestinataireDe,
  getStatutTransfertAffiche,
} from "../lib/transferts";
import type { User } from "../App";
import type { SortieRecord, EntreeRecord } from "../lib/movements";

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
  const [sorties, setSorties] = useState<SortieRecord[]>([]);
  const [entrees, setEntrees] = useState<EntreeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let annule = false;
    async function charger() {
      try {
        setLoading(true);
        setError(null);

        // Les deux registres sont lus EN PARALLÈLE depuis la base Strapi :
        // - arrivées de matériel  -> /api/entrees (module « Arrivée Matériel »)
        // - sorties remises       -> /api/sorties (remises au dépositaire)
        const [sortiesChargees, resultatEntrees, transfertsCharges] = await Promise.all([
          fetchAllSortiesOrThrow().catch(() => null),
          fetchEntreesDetail(),
          fetchTransferts().catch(() => []),
        ]);
        if (annule) return;

        const perimetre = {
          role: user.role,
          name: user.name,
          department: user.department,
        };

        const { direction: directionUtil } = splitDepartement(user.department || "");
        const orga = (v?: string) => {
          const x = (v || "").toLowerCase().trim();
          const y = directionUtil.toLowerCase().trim();
          if (!x || !y) return false;
          if (x === y) return true;
          if (x.startsWith(y + " ") || y.startsWith(x + " ")) return true;
          if (x.length >= 3 && y.includes(x)) return true;
          if (y.length >= 3 && x.includes(y)) return true;
          return false;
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
        const demandesValidees: EntreeRecord[] =
          user.role === "demandeur"
            ? (sortiesDirection || [])
                .filter(
                  (sortie) =>
                    !!sortie.demandeReference &&
                    orga(sortie.direction) &&
                    (sortie.statut === "Validée" ||
                      sortie.statut === "Sortie effectuée") &&
                    sortie.magasinier_signed === true &&
                    sortie.depositaire_signed === true &&
                    sortie.logistique_signed === true
                )
                .map((sortie) => {
                  const lignes = sortie.lignes || [];
                  return {
                    id: `demande-arrivee-${sortie.id}`,
                    reference: sortie.demandeReference || sortie.reference,
                    dateEntree:
                      sortie.dateSignatureLogistique || sortie.dateSortie,
                    materiel: sortie.materiel,
                    categorie: sortie.categorie,
                    quantite: quantiteSortie(sortie),
                    fournisseur: "Demande validée — à réceptionner",
                    numeroFacture: "",
                    direction: sortie.direction,
                    service: sortie.serviceDemandeur,
                    statut: "Validée",
                    responsable: sortie.demandeur || sortie.beneficiaire,
                    documents: [],
                    total: lignes.reduce(
                      (sum, ligne) => sum + (Number(ligne.montant) || 0),
                      0
                    ),
                    lignes: lignes.map((ligne, index) => ({
                      numeroOrdre: index + 1,
                      documentId: ligne.documentId,
                      designation: ligne.designation,
                      espece: sortie.categorie,
                      unite: "unité",
                      quantite: ligne.quantite,
                      prixUnitaire: ligne.valeurUnitaire || 0,
                      montant: ligne.montant || 0,
                      nomenclature: ligne.materiel?.nomenclature || "",
                      pieceJustificative: "",
                      observation: ligne.observations || "",
                    })),
                  };
                })
            : [];

        // Transferts : arrivée (destination = ma direction) -> entrée ;
        // départ (origine = ma direction) -> sortie.
        const transfertsArrivees: EntreeRecord[] = (transfertsCharges || [])
          .filter(
            (t) =>
              getStatutTransfertAffiche(t) === "Validée" &&
              orga(directionDestinataireDe(t))
          )
          .map((t) => ({
            id: `trf-entree-${t.id}`,
            reference: t.reference,
            dateEntree: t.date,
            materiel: t.materiel,
            categorie: "Transfert",
            quantite: t.quantite,
            fournisseur: "Transfert entrant",
            numeroFacture: "",
            direction: directionDestinataireDe(t),
            service: "",
            statut: "Validée" as const,
            responsable: t.createur,
            documents: [],
          }));
        const transfertsSorties: SortieRecord[] = (transfertsCharges || [])
          .filter(
            (t) =>
              getStatutTransfertAffiche(t) === "Validée" && orga(t.direction)
          )
          .map((t) => ({
            id: `trf-sortie-${t.id}`,
            reference: t.reference,
            dateSortie: t.date,
            materiel: t.materiel,
            categorie: "Transfert",
            quantite: t.quantite,
            serviceDemandeur: t.serviceSource,
            direction: t.direction,
            beneficiaire: directionDestinataireDe(t),
            responsable: t.createur,
            statut: "Sortie effectuée" as const,
            justificatif: t.motif || "Transfert",
            documents: [],
          }));

        const sortiesPerimetreRemises =
          sortiesBase === null ? null : [...sortiesBase, ...transfertsSorties];
        const entreesPerimetreDirection =
          entreesBase === null
            ? null
            : [...entreesBase, ...transfertsArrivees, ...demandesValidees];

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

  const totalSorties = sorties.reduce((acc, s) => acc + montantSortie(s), 0);
  const totalArrivees = entrees.reduce((acc, e) => acc + montantEntree(e), 0);

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>
          <BookOpen className="mr-2 h-4 w-4" />
          Mini-journal — {directionUtilisateur}
        </CardTitle>
        <CardDescription>
          Registre des arrivées de matériel et des sorties remises de votre direction
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Tabs defaultValue="arrivees">
          <TabsList>
            <TabsTrigger value="arrivees">
              Arrivées ({entrees.length})
            </TabsTrigger>
            <TabsTrigger value="sorties">
              Sorties ({sorties.length})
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
            {sorties.length === 0 ? (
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
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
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
