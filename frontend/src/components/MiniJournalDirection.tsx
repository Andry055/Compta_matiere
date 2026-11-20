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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";
import { toast } from "sonner";
import {
  BookOpen,
  List,
  AlertTriangle,
  Eye,
  Printer,
  Download,
} from "lucide-react";

import {
  fetchAllSortiesOrThrow,
  fetchEntreeParId,
  fetchEntreesDetail,
  fetchTransferts,
  fetchDirections,
  fetchRemisesDetenteurs,
  type RemiseDetenteur,
} from "../lib/api";
import {
  sortiesPerimetre,
  entreesPerimetre,
  splitDepartement,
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
  arriveeDepuisTransfert,
  arriveeDepuisSortie,
  retirerMateriauxTransferes,
} from "../lib/arriveesDirection";
import { LigneSortie, transfertEnSortie } from "../lib/sortiesDirection";
import { fetchTaillePageMiniJournal } from "../lib/parametres";
import {
  genererExcelTableau,
  genererPdfTableau,
  type TableauExport,
} from "../lib/exportsTableau";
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

/** Date lisible (jj/mm/aaaa) pour les fichiers exportés. */
function formaterDate(valeur?: string | null): string {
  if (!valeur) return "—";
  const date = new Date(valeur);
  return Number.isNaN(date.getTime())
    ? valeur
    : date.toLocaleDateString("fr-FR");
}

/** Nom de fichier sans accents ni espaces. */
function slug(valeur: string): string {
  return valeur
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .toLowerCase();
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

/**
 * Nomenclature(s) d'une ENTRÉE, lue dans ses lignes de la base
 * (`entree_lignes.nomenclature`). Plusieurs lignes de nomenclatures
 * différentes sont listées une seule fois, séparées par une virgule.
 */
function nomenclatureEntree(e: EntreeRecord): string {
  const nomenclatures = Array.from(
    new Set(
      (e.lignes ?? [])
        .map((l) => (l.nomenclature || "").trim())
        .filter(Boolean)
    )
  );
  return nomenclatures.length > 0 ? nomenclatures.join(", ") : "—";
}

/**
 * Nomenclature(s) d'une SORTIE : la ligne de sortie ne la stocke pas, elle
 * vient de la FICHE MATÉRIEL rattachée (`materials.nomenclature`, peuplée
 * par `/api/sorties`).
 */
function nomenclatureSortie(s: SortieRecord): string {
  const nomenclatures = Array.from(
    new Set(
      (s.lignes ?? [])
        .map((l) => (l.materiel?.nomenclature || "").trim())
        .filter(Boolean)
    )
  );
  return nomenclatures.length > 0 ? nomenclatures.join(", ") : "—";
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

/**
 * Détenteur / fonction d'une sortie, lus dans la BASE.
 *
 * Le circuit « Remise au détenteur » enregistre un détenteur PAR LIGNE de
 * sortie (table `remise_detenteur_lignes`) : la sortie elle-même ne porte pas
 * `detenteur_nom` (seul l'ancien circuit de remise le renseignait). On résout
 * donc la remise du dossier par son documentId (à défaut sa référence), puis
 * la ligne de remise de la ligne de sortie affichée, sinon la première.
 * Repli final : les champs de la sortie, puis le détenteur déclaré sur la
 * demande d'origine (« Nom, fonction »).
 */
function detenteurDepuisBase(
  ligne: LigneSortie,
  remises: RemiseDetenteur[]
): { nom?: string; fonction?: string; dateRemise?: string } {
  const remise = remises.find(
    (r) =>
      (!!ligne.documentId && r.sortie?.documentId === ligne.documentId) ||
      (!!ligne.reference && r.sortie?.reference === ligne.reference)
  );
  const premiereLigne = ligne.lignes?.[0];
  const ligneRemise =
    (premiereLigne?.documentId
      ? remise?.lignes?.find(
          (l) => l.sortie_ligne?.documentId === premiereLigne.documentId
        )
      : undefined) ?? remise?.lignes?.[0];

  // Détenteur déclaré à la demande : texte libre « Nom, Fonction ».
  const declare = (premiereLigne?.detenteur || "").trim();
  const virgule = declare.indexOf(",");
  const nomDeclare = virgule >= 0 ? declare.slice(0, virgule).trim() : declare;
  const fonctionDeclaree =
    virgule >= 0 ? declare.slice(virgule + 1).trim() : "";

  return {
    nom:
      (ligne.detenteurNom || "").trim() ||
      (ligneRemise?.detenteur_nom || "").trim() ||
      nomDeclare ||
      undefined,
    fonction:
      (ligne.detenteurFonction || "").trim() ||
      (ligneRemise?.detenteur_fonction || "").trim() ||
      fonctionDeclaree ||
      undefined,
    dateRemise: ligne.dateRemise || remise?.date_remise || undefined,
  };
}

/**
 * Pagination du mini-journal : la taille de page vient du paramètre système
 * (5 par défaut), et chaque onglet possède sa propre page courante.
 */
function PaginationMiniJournal({
  page,
  pages,
  debut,
  fin,
  total,
  libelle,
  onChange,
}: {
  page: number;
  pages: number;
  debut: number;
  fin: number;
  total: number;
  libelle: string;
  onChange: (page: number) => void;
}) {
  if (total === 0) return null;
  return (
    <nav className="cm-mini-pager" aria-label={`Pagination ${libelle}`}>
      <span className="cm-mini-pager-info">
        Lignes {debut + 1} à {fin} sur {total}
      </span>
      <div className="cm-mini-pager-controls">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onChange(page - 1)}
          disabled={page === 1}
          aria-label={`Page précédente — ${libelle}`}
        >
          Précédent
        </Button>
        <span className="cm-mini-pager-label">
          Page <strong>{page}</strong> sur {pages}
        </span>
        <Button
          variant="outline"
          size="sm"
          onClick={() => onChange(page + 1)}
          disabled={page === pages}
          aria-label={`Page suivante — ${libelle}`}
        >
          Suivant
        </Button>
      </div>
    </nav>
  );
}

export function MiniJournalDirection({ user }: MiniJournalDirectionProps) {
  const [sorties, setSorties] = useState<LigneSortie[]>([]);
  const [entrees, setEntrees] = useState<EntreeRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Taille de page lue en base (paramètre système), 5 par défaut.
  const [taillePage, setTaillePage] = useState(5);
  const [pageArrivees, setPageArrivees] = useState(1);
  const [pageSorties, setPageSorties] = useState(1);
  // Onglet actif : détermine le registre exporté en PDF / Excel.
  const [onglet, setOnglet] = useState<"arrivees" | "sorties">("arrivees");
  // Filtre par direction (administrateur uniquement) : permet de consulter
  // les entrants direction par direction sans changer le tri par date.
  const [filtreDirection, setFiltreDirection] = useState<string>("toutes");
  // Détail d'une arrivée : fiche relue dans la BASE (GET /api/entrees/:id).
  const [selectedEntree, setSelectedEntree] = useState<EntreeRecord | null>(null);
  const [entreeOpen, setEntreeOpen] = useState(false);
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
        const [
          sortiesChargees,
          resultatEntrees,
          transfertsCharges,
          directions,
          taillePageMini,
          remisesChargees,
        ] = await Promise.all([
          fetchAllSortiesOrThrow().catch(() => null),
          fetchEntreesDetail(),
          fetchTransferts().catch(() => []),
          // Référentiel des directions : permet de rapprocher l'abréviation du
          // département (« DRH - … ») du nom porté par les transferts
          // (« Direction des Ressources Humaines »).
          fetchDirections().catch(() => []),
          // Pagination : valeur persistée en base (5 par défaut).
          fetchTaillePageMiniJournal(),
          // Détenteurs réellement enregistrés en base, par ligne de sortie
          // (module « Remise au détenteur »). Lecture seule ; un rôle sans
          // cette permission retombe sur les champs de la sortie/demande.
          fetchRemisesDetenteurs().catch(() => null),
        ]);
        if (annule) return;

        const perimetre = {
          role: user.role,
          name: user.name,
          department: user.department,
        };
        const estAdmin = user.role === "admin";

        const sortiesDirection = sortiesChargees
          ? sortiesPerimetre(sortiesChargees, perimetre)
          : null;
        const sortiesBase = sortiesDirection
          ? sortiesDirection.filter(estRemise).map((s) => {
              // Détenteur/fonction/date de remise lus en base : remise au
              // détenteur, sinon champs de la sortie puis de la demande.
              const detenteur = detenteurDepuisBase(
                s,
                remisesChargees || []
              );
              return {
                ...s,
                detenteurNom: detenteur.nom,
                detenteurFonction: detenteur.fonction,
                dateRemise: detenteur.dateRemise,
              };
            })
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
        // Onglet « Entrants » : pour l'administration et les rôles habilités,
        // il reflète UNIQUEMENT la table « Arrivée Matériel » (/api/entrees),
        // toutes directions confondues. Les arrivées reconstituées depuis les
        // demandes/transferts restent réservées au périmètre du demandeur.
        // Pour l'administrateur (consultation globale), les demandes validées
        // de TOUTES les directions sont également affichées en arrivées.
        const demandesValidees: EntreeRecord[] = estAdmin
          ? (sortiesDirection || [])
              .filter(
                (s) =>
                  !!s.demandeReference &&
                  (s.statut === "Validée" ||
                    s.statut === "Sortie effectuée" ||
                    (s.magasinier_signed === true &&
                      s.depositaire_signed === true &&
                      s.logistique_signed === true))
              )
              .map(arriveeDepuisSortie)
          : user.role === "demandeur"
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
        // Pour l'administrateur (consultation globale), les transferts de
        // TOUTES les directions sont affichés (entrants comme sortants), sans
        // filtre sur la direction du compte.
        const transfertsArrivees: EntreeRecord[] = estAdmin
          ? transfertsValides.map(arriveeDepuisTransfert)
          : user.role === "demandeur"
            ? arriveesParTransfert(transfertsValides, contexteArrivees)
            : [];
        // Même composition que la page Sorties : la ligne garde le transfert
        // d'origine pour ouvrir son détail propre (signatures, PDF).
        const transfertsSorties: LigneSortie[] = estAdmin
          ? transfertsValides.map(transfertEnSortie)
          : transfertsValides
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
        setTaillePage(taillePageMini);
        setPageArrivees(1);
        setPageSorties(1);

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
  const isAdmin = user.role === "admin";
  // Liste des entrants effectivement affichés : pour l'administrateur, filtrage
  // par direction possible (« Toutes » par défaut) sans changer le tri par date.
  const entreesAffichees =
    isAdmin && filtreDirection !== "toutes"
      ? entrees.filter((e) => e.direction === filtreDirection)
      : entrees;
  const sortiesAffichees =
    isAdmin && filtreDirection !== "toutes"
      ? sorties.filter((s) => s.direction === filtreDirection)
      : sorties;
  const totalSorties = sortiesAffichees.reduce(
    (acc, s) => acc + montantSortie(s),
    0
  );
  const totalArrivees = entreesAffichees.reduce(
    (acc, e) => acc + montantEntree(e),
    0
  );
  const canExport = user.role !== "demandeur";

  // Découpage en pages (taille issue du paramètre système) : les totaux et
  // légendes restent calculés sur l'ensemble du registre, jamais sur la page.
  const pagesArrivees = Math.max(
    1,
    Math.ceil(entreesAffichees.length / taillePage)
  );
  const pageArriveesCourante = Math.min(pageArrivees, pagesArrivees);
  const debutArrivees = (pageArriveesCourante - 1) * taillePage;
  const lignesArrivees = entreesAffichees.slice(
    debutArrivees,
    debutArrivees + taillePage
  );

  const pagesSorties = Math.max(
    1,
    Math.ceil(sortiesAffichees.length / taillePage)
  );
  const pageSortiesCourante = Math.min(pageSorties, pagesSorties);
  const debutSorties = (pageSortiesCourante - 1) * taillePage;
  const lignesSorties = sortiesAffichees.slice(
    debutSorties,
    debutSorties + taillePage
  );

  /**
   * Tableau exportable d'un onglet, construit à partir des lignes chargées
   * depuis la base (entrées, transferts, sorties remises). L'export couvre
   * tout le registre de la direction, pas seulement la page affichée.
   */
  const construireTableau = (cible: "arrivees" | "sorties"): TableauExport => {
    const edition = new Date().toLocaleDateString("fr-FR");
    const direction = isAdmin
      ? "Toutes les directions"
      : directionUtilisateur || "Direction";
    const nomFichier = `mini-journal-${slug(direction)}-${cible}`;

    if (cible === "arrivees") {
      return {
        titre: `Mini-journal — ${direction} — Arrivées de matériel`,
        sousTitre: `${entreesAffichees.length} arrivée(s) — total : ${formaterMontant(
          totalArrivees
        )} — édité le ${edition}`,
        colonnes: [
          "Référence",
          "Date entrée",
          "Fournisseur",
          "Demandeur",
          "Direction",
          "Matériel",
          "Nomenclature",
          "Quantité",
          "Montant",
        ],
        lignes: entreesAffichees.map((e) => {
          const montant = montantEntree(e);
          return [
            e.reference,
            formaterDate(e.dateEntree),
            e.fournisseur || "—",
            e.demandeur || "—",
            e.direction || "—",
            e.lignes && e.lignes.length > 0
              ? e.lignes
                  .map(
                    (ligne) =>
                      `${ligne.designation} (${ligne.quantite} ${
                        ligne.unite || "unité"
                      })`
                  )
                  .join(", ")
              : e.materiel,
            nomenclatureEntree(e),
            quantiteEntree(e),
            montant > 0 ? formaterMontant(montant) : "—",
          ];
        }),
        nomFichier,
      };
    }

    if (isDemandeur) {
      return {
        titre: `Mini-journal — ${direction} — Transferts sortants`,
        sousTitre: `${sortiesAffichees.length} transfert(s) validé(s) — édité le ${edition}`,
        colonnes: [
          "Référence",
          "Date transfert",
          "Direction d'origine",
          "Direction destinataire",
          "Matériel",
          "Quantité",
          "Statut",
        ],
        lignes: sortiesAffichees.map((s) => [
          s.reference,
          formaterDate(s.dateSortie),
          s.direction || "—",
          s.beneficiaire || "—",
          s.materiel,
          quantiteSortie(s),
          s.statut,
        ]),
        nomFichier,
      };
    }

    return {
      titre: `Mini-journal — ${direction} — Sorties remises`,        sousTitre: `${sortiesAffichees.length} sortie(s) — total : ${formaterMontant(
          totalSorties
        )} — édité le ${edition}`,
      colonnes: [
        "Référence",
        "Date sortie",
        "Date remise",
        "Direction",
        "Détenteur",
        "Fonction",
        "Matériel",
        "Nomenclature",
        "Quantité",
        "État",
        "Valeur unitaire",
        "Montant",
      ],        lignes: sortiesAffichees.map((s) => {
        const premiereLigne = s.lignes?.[0];
        return [
          s.reference,
          formaterDate(s.dateSortie),
          formaterDate(s.dateRemise),
          s.direction || "—",
          s.detenteurNom || "—",
          s.detenteurFonction || "—",
          `${premiereLigne?.designation || s.materiel}${
            s.lignes && s.lignes.length > 1 ? ` (+${s.lignes.length - 1})` : ""
          }`,
          nomenclatureSortie(s),
          quantiteSortie(s),
          premiereLigne?.etat || "—",
          premiereLigne?.valeurUnitaire != null
            ? formaterMontant(premiereLigne.valeurUnitaire)
            : "—",
          montantSortie(s) > 0 ? formaterMontant(montantSortie(s)) : "—",
        ];
      }),
      nomFichier,
    };
  };

  const exporterPdf = () => {
    try {
      genererPdfTableau(construireTableau(onglet));
    } catch (erreur) {
      console.error("Erreur lors de l'export PDF du mini-journal", erreur);
      toast.error("Impossible de générer le PDF du mini-journal.");
    }
  };

  const exporterExcel = () => {
    genererExcelTableau(construireTableau(onglet)).catch((erreur) => {
      console.error("Erreur lors de l'export Excel du mini-journal", erreur);
      toast.error("Impossible de générer le fichier Excel du mini-journal.");
    });
  };

  const registreCourant = onglet === "arrivees" ? entrees : sorties;

  /**
   * Ouvre la fiche d'une arrivée en la RELISANT en base (documentId de
   * l'entrée) : le détail affiché est celui du serveur, jamais une copie
   * locale. Les arrivées reconstituées (transfert / demande validée) n'ont
   * pas d'entrée en base : la fiche déjà chargée est conservée, et le modal
   * relit sa source d'origine (rafraichirArrivee).
   */
  const openEntreeDetail = async (entree: EntreeRecord) => {
    setSelectedEntree(entree);
    setEntreeOpen(true);
    if (entree.origine) return;
    try {
      const fraiche = await fetchEntreeParId(entree.id);
      setSelectedEntree(fraiche);
    } catch {
      // Repli silencieux : la ligne déjà chargée reste affichée.
    }
  };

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
      <CardHeader className="flex flex-row items-start justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <CardTitle>
            <BookOpen className="mr-2 h-4 w-4" />
            Mini-journal — {isAdmin ? "Toutes les directions" : directionUtilisateur}
          </CardTitle>
          <CardDescription>
            {isDemandeur
              ? "Registre des arrivées de matériel et des transferts validés de votre direction"
              : isAdmin
                ? "Registre des arrivées de matériel et des sorties remises de toutes les directions"
                : "Registre des arrivées de matériel et des sorties remises de votre direction"}
          </CardDescription>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={exporterPdf}
            disabled={registreCourant.length === 0}
            title="Télécharger le registre affiché en PDF"
          >
            <Printer className="mr-1 h-3.5 w-3.5" />
            PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={exporterExcel}
            disabled={registreCourant.length === 0}
            title="Télécharger le registre affiché en Excel (.xlsx)"
          >
            <Download className="mr-1 h-3.5 w-3.5" />
            Excel
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isAdmin && (
          <div className="mb-3 flex items-center gap-2">
            <span className="text-sm text-muted-foreground">Direction :</span>
            <Select value={filtreDirection} onValueChange={setFiltreDirection}>
              <SelectTrigger className="w-56">
                <SelectValue placeholder="Toutes les directions" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="toutes">Toutes les directions</SelectItem>
                {Array.from(
                  new Set(
                    [...entrees, ...sorties].map((x) => x.direction).filter(Boolean)
                  )
                ).map((d) => (
                  <SelectItem key={d} value={d}>
                    {d}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        )}
        <Tabs
          value={onglet}
          onValueChange={(valeur) =>
            setOnglet(valeur === "sorties" ? "sorties" : "arrivees")
          }
        >
          <TabsList>
            <TabsTrigger value="arrivees">
              Entrants ({entreesAffichees.length})
            </TabsTrigger>
            <TabsTrigger value="sorties">
              {isDemandeur
                ? `Sortants (${sortiesAffichees.length})`
                : `Sorties (${sortiesAffichees.length})`}
            </TabsTrigger>
          </TabsList>

          {/* ── Arrivées de matériel (base Strapi / Entrées) ─────────────── */}
          <TabsContent value="arrivees">
            {entreesAffichees.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Aucune arrivée de matériel enregistrée pour votre direction.
              </p>
            ) : (
              <>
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
                      <TableHead>Demandeur</TableHead>
                      <TableHead>Direction</TableHead>
                      <TableHead>Matériel</TableHead>
                      <TableHead>Nomenclature</TableHead>
                      <TableHead className="text-right">Qté</TableHead>
                      <TableHead className="text-right">Montant</TableHead>
                      <TableHead className="w-12" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lignesArrivees.map((e) => {
                      const montant = montantEntree(e);
                      return (
                        <TableRow key={e.id}>
                          <TableCell>{e.reference}</TableCell>
                          <TableCell>{e.dateEntree}</TableCell>
                          <TableCell>{e.fournisseur || "—"}</TableCell>
                          <TableCell>{e.demandeur || "—"}</TableCell>
                          <TableCell>{e.direction || "—"}</TableCell>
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
                          <TableCell>{nomenclatureEntree(e)}</TableCell>
                          <TableCell className="text-right">
                            {quantiteEntree(e)}
                          </TableCell>
                          <TableCell className="text-right font-medium">
                            {montant > 0 ? formaterMontant(montant) : "—"}
                          </TableCell>
                          <TableCell>
                            <button
                              title="Voir détails"
                              aria-label={`Détails de l'arrivée ${e.reference}`}
                              onClick={() => void openEntreeDetail(e)}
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
                        colSpan={7}
                        className="font-medium text-right"
                      >
                        Total général : {formaterMontant(totalArrivees)}
                      </TableCell>
                      <TableCell />
                      <TableCell />
                      <TableCell />
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
              <PaginationMiniJournal
                page={pageArriveesCourante}
                pages={pagesArrivees}
                debut={debutArrivees}
                fin={debutArrivees + lignesArrivees.length}
                total={entrees.length}
                libelle="des arrivées"
                onChange={setPageArrivees}
              />
              </>
            )}
          </TabsContent>

          {/* ── Sorties remises (base Strapi / Sorties) ──────────────────── */}
          <TabsContent value="sorties">
            {isDemandeur ? (
              sortiesAffichees.length === 0 ? (
                <p className="p-8 text-center text-sm text-muted-foreground">
                  Aucun transfert validé ne part de votre direction.
                </p>
              ) : (
                <>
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
                      {lignesSorties.map((s) => (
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
                <PaginationMiniJournal
                  page={pageSortiesCourante}
                  pages={pagesSorties}
                  debut={debutSorties}
                  fin={debutSorties + lignesSorties.length}
                  total={sorties.length}
                  libelle="des sorties"
                  onChange={setPageSorties}
                />
                </>
              )
            ) : sortiesAffichees.length === 0 ? (
              <p className="p-8 text-center text-sm text-muted-foreground">
                Aucun matériel remis pour votre direction pour le moment.
              </p>
            ) : (
              <>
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
                      <TableHead>Direction</TableHead>
                      <TableHead>Détenteur</TableHead>
                      <TableHead>Fonction</TableHead>
                      <TableHead>Matériel</TableHead>
                      <TableHead>Nomenclature</TableHead>
                      <TableHead className="text-right">Qté</TableHead>
                      <TableHead>État</TableHead>
                      <TableHead className="text-right">Valeur un.</TableHead>
                      <TableHead className="text-right">Montant</TableHead>
                      <TableHead className="w-12" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {lignesSorties.map((s) => {
                      const premiereLigne = s.lignes?.[0];
                      return (
                        <TableRow key={s.documentId || s.id}>
                          <TableCell>{s.reference}</TableCell>
                          <TableCell>{s.dateSortie}</TableCell>
                          <TableCell>{s.dateRemise || "—"}</TableCell>
                          <TableCell>{s.direction || "—"}</TableCell>
                          <TableCell>{s.detenteurNom || "—"}</TableCell>
                          <TableCell>{s.detenteurFonction || "—"}</TableCell>
                          <TableCell>
                            {premiereLigne?.designation || s.materiel}
                            {s.lignes && s.lignes.length > 1
                              ? ` (+${s.lignes.length - 1})`
                              : ""}
                          </TableCell>
                          <TableCell>{nomenclatureSortie(s)}</TableCell>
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
                      <TableCell />
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
              <PaginationMiniJournal
                page={pageSortiesCourante}
                pages={pagesSorties}
                debut={debutSorties}
                fin={debutSorties + lignesSorties.length}
                total={sortiesAffichees.length}
                libelle="des sorties"
                onChange={setPageSorties}
              />
              </>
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

      {/* Détail d'une arrivée : fiche relue dans la base. Le rôle connecté et
          le rafraîchissement serveur branchent le circuit des 3 signatures. */}
      <MovementDetailModal
        open={entreeOpen}
        type="entree"
        entree={selectedEntree}
        initialTab="details"
        canExport={canExport}
        user={user}
        onChanged={() => {
          if (!selectedEntree || selectedEntree.origine) return;
          void fetchEntreeParId(selectedEntree.id)
            .then((fraiche) => setSelectedEntree(fraiche))
            .catch(() => {
              // Repli silencieux : la fiche déjà affichée reste valable.
            });
        }}
        onClose={() => setEntreeOpen(false)}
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
