import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  Armchair,
  ChevronLeft,
  ChevronRight,
  Eye,
  Laptop,
  Network,
  Package,
  Printer,
  RefreshCw,
  Search,
  Server,
  Smartphone,
  Truck,
  XCircle,
  Zap,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { MaterialOption } from "@/lib/api";

/** Libellés affichés des statuts de stock (énumération `material.statut`). */
export const LIBELLES_STATUT_STOCK: Record<string, string> = {
  en_stock: "En Stock",
  distribue: "Distribué",
  maintenance: "Maintenance",
  reforme: "Réformé",
  sortie: "Sorti",
};

/** Nombre de cartes affichées par page. */
export const TAILLE_PAGE = 6;

interface InventaireDistributionProps {
  /** Fiches RÉELLEMENT lues en base (GET /api/materials). */
  materials: MaterialOption[];
  isRefreshing: boolean;
  messageErreur: string | null;
  derniereSync: Date | null;
  onRefresh: () => void;
  /** Ouvre le formulaire d'ordre de sortie prérempli avec ce matériel. */
  onAjouter: (material: MaterialOption) => void;
  /** Ouvre la fiche complète du matériel. */
  onDetails: (material: MaterialOption) => void;
}

type NiveauStock = {
  libelle: "En stock" | "Stock faible" | "Rupture";
  /** Pastille de couleur : seul repère coloré, sans fond ni barre. */
  pastille: string;
};

/** Trois niveaux de stock affichés sur la carte :
 *  > 5 « En stock », 1 à 5 « Stock faible », 0 « Rupture ». */
export function niveauStock(quantite: number): NiveauStock {
  if (quantite <= 0) {
    return { libelle: "Rupture", pastille: "bg-destructive" };
  }
  if (quantite <= 5) {
    return { libelle: "Stock faible", pastille: "bg-amber-500" };
  }
  return { libelle: "En stock", pastille: "bg-emerald-500" };
}

/** Icône associée à la catégorie d'un matériel. La catégorie est libre en
 *  base : on reconnaît des mots-clés, sinon on retombe sur le colis. */
export function iconeCategorie(categorie?: string): LucideIcon {
  const texte = categorie ?? "";
  const regles: Array<{ mots: RegExp; Icone: LucideIcon }> = [
    { mots: /réseau|reseau|wifi|routeur|switch|fibre|baie/i, Icone: Network },
    { mots: /imprim|impression|scanner|fax/i, Icone: Printer },
    {
      mots: /informat|ordinateur|portable|laptop|écran|ecran|moniteur/i,
      Icone: Laptop,
    },
    {
      mots: /téléphone|telephone|smartphone|mobile/i,
      Icone: Smartphone,
    },
    { mots: /serveur|stockage|nas/i, Icone: Server },
    { mots: /mobilier|bureau|chaise|armoire|table/i, Icone: Armchair },
    { mots: /électric|electric|énergie|energie|onduleur/i, Icone: Zap },
  ];
  return regles.find(({ mots }) => mots.test(texte))?.Icone ?? Package;
}

/** Photo réelle de la fiche si elle existe, sinon l'icône de la catégorie. */
function VignetteMateriel({ material }: { material: MaterialOption }) {
  const photo = material.photos?.[0] || material.photoDeLigne;
  const [photoIndisponible, setPhotoIndisponible] = useState(false);
  const Icone = iconeCategorie(material.categorie);

  if (photo && !photoIndisponible) {
    return (
      <img
        src={photo}
        alt={material.designation}
        onError={() => setPhotoIndisponible(true)}
        className="h-10 w-10 shrink-0 rounded-md border border-border object-cover"
      />
    );
  }
  return (
    <div
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40 text-muted-foreground"
      aria-hidden="true"
    >
      <Icone className="h-5 w-5" />
    </div>
  );
}

/** Carte d'un matériel : identité, prix unitaire, stock et actions. */
function CarteMateriel({
  material,
  onAjouter,
  onDetails,
}: {
  material: MaterialOption;
  onAjouter: (material: MaterialOption) => void;
  onDetails: (material: MaterialOption) => void;
}) {
  const stock = material.quantiteStock ?? 0;
  const niveau = niveauStock(stock);
  const valeurManquante =
    material.valeurUnitaire === null ||
    material.valeurUnitaire === undefined ||
    material.valeurUnitaire <= 0;
  const indisponible = valeurManquante || stock <= 0;
  const statut = material.statut ?? "";
  const libelleStatut =
    statut && statut !== "en_stock"
      ? LIBELLES_STATUT_STOCK[statut] ?? statut
      : "";

  return (
    <article className="flex h-full flex-col gap-3 rounded-lg border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <VignetteMateriel material={material} />
        <div className="flex flex-col items-end gap-1">
          <span className="inline-flex items-center gap-1.5 rounded-md border border-border px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
            <span
              className={`h-1.5 w-1.5 rounded-full ${niveau.pastille}`}
              aria-hidden="true"
            />
            {niveau.libelle}
          </span>
          {libelleStatut && (
            <span className="text-[11px] text-muted-foreground">
              {libelleStatut}
            </span>
          )}
        </div>
      </div>

      <div className="min-w-0">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug">
          {material.designation}
        </h3>
        {(material.categorie || material.nomenclature) && (
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground">
            {material.categorie && <span>{material.categorie}</span>}
            {material.categorie && material.nomenclature && (
              <span aria-hidden="true">·</span>
            )}
            {material.nomenclature && (
              <span>
                Nomenclature{" "}
                <span className="font-mono text-foreground/80">
                  {material.nomenclature}
                </span>
              </span>
            )}
          </p>
        )}
      </div>

      <div className="mt-auto space-y-3">
        <div className="flex items-baseline gap-1.5">
          {valeurManquante ? (
            <span className="text-sm text-muted-foreground">
              Valeur non renseignée
            </span>
          ) : (
            <>
              <span className="text-lg font-semibold tabular-nums">
                {material.valeurUnitaire!.toLocaleString("fr-FR")}
              </span>
              <span className="text-[11px] text-muted-foreground">
                FCFA / unité
              </span>
            </>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-border pt-2 text-xs">
          <span className="text-muted-foreground">Quantité en stock</span>
          <span className="font-medium tabular-nums">{stock}</span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            className="min-w-0 flex-1 gap-1.5"
            onClick={() => onAjouter(material)}
            disabled={indisponible}
          >
            {stock <= 0 ? (
              <>
                <XCircle className="h-3.5 w-3.5" />
                Rupture de stock
              </>
            ) : valeurManquante ? (
              <>
                <AlertTriangle className="h-3.5 w-3.5" />
                Valeur manquante
              </>
            ) : (
              <>
                <Truck className="h-3.5 w-3.5" />
                Ajouter à l'ordre de sortie
              </>
            )}
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="h-8 w-8 shrink-0 p-0"
            onClick={() => onDetails(material)}
            title="Détails"
            aria-label="Détails"
          >
            <Eye className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </article>
  );
}

/**
 * Inventaire de la page Distribution : recherche instantanée, filtres par
 * catégorie générés depuis les fiches lues en base, grille de cartes sobre et
 * pagination de 6 éléments. Aucun appel réseau ici : les données et les
 * rafraîchissements viennent du parent (`useMaterialsLive`).
 */
export function InventaireDistribution({
  materials,
  isRefreshing,
  messageErreur,
  derniereSync,
  onRefresh,
  onAjouter,
  onDetails,
}: InventaireDistributionProps) {
  const [recherche, setRecherche] = useState<string>("");
  const [filtreStatut, setFiltreStatut] = useState<string>("all");
  const [filtreCategorie, setFiltreCategorie] = useState<string>("all");
  const [page, setPage] = useState<number>(1);

  // Un nouveau filtre relance la lecture depuis la première page.
  useEffect(() => {
    setPage(1);
  }, [recherche, filtreStatut, filtreCategorie]);

  // Catégories proposées = celles des fiches du serveur : aucune liste codée
  // en dur, une catégorie ajoutée en base apparaît directement.
  // Les matériels en rupture (quantité 0) ne sont pas affichés dans
  // l'inventaire de distribution : seul le stock réellement sort able est
  // proposé à l'ordre de sortie.
  const materialsDisponibles = materials.filter(
    (material) => (material.quantiteStock ?? 0) > 0
  );

  const categoriesDisponibles = Array.from(
    new Set(
      materialsDisponibles
        .map((material) => material.categorie)
        .filter((categorie): categorie is string => !!categorie)
    )
  ).sort((a, b) => a.localeCompare(b, "fr"));

  const terme = recherche.trim().toLowerCase();
  const materielsFiltres = materialsDisponibles.filter((material) => {
    const correspondRecherche =
      !terme ||
      [material.designation, material.categorie, material.nomenclature]
        .filter((valeur): valeur is string => !!valeur)
        .some((valeur) => valeur.toLowerCase().includes(terme));
    const correspondStatut =
      filtreStatut === "all" || material.statut === filtreStatut;
    const correspondCategorie =
      filtreCategorie === "all" || material.categorie === filtreCategorie;
    return correspondRecherche && correspondStatut && correspondCategorie;
  });

  // Pagination : 6 matériels par page.
  const nbPages = Math.max(1, Math.ceil(materielsFiltres.length / TAILLE_PAGE));
  const pageCourante = Math.min(page, nbPages);
  const premierIndex = (pageCourante - 1) * TAILLE_PAGE;
  const materielsPage = materielsFiltres.slice(
    premierIndex,
    premierIndex + TAILLE_PAGE
  );

  const reinitialiser = () => {
    setRecherche("");
    setFiltreStatut("all");
    setFiltreCategorie("all");
    setPage(1);
  };

  const filtreActif =
    terme !== "" || filtreStatut !== "all" || filtreCategorie !== "all";

  return (
    <div className="space-y-4">
      {/* Barre de recherche et filtres */}
      <div className="space-y-3 rounded-lg border border-border bg-card p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Rechercher par désignation, nomenclature, catégorie..."
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select value={filtreStatut} onValueChange={setFiltreStatut}>
            <SelectTrigger className="w-full sm:w-48">
              <SelectValue placeholder="Statut" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Tous les statuts</SelectItem>
              <SelectItem value="en_stock">En stock</SelectItem>
              <SelectItem value="distribue">Distribué</SelectItem>
              <SelectItem value="maintenance">Maintenance</SelectItem>
              <SelectItem value="reforme">Réformé</SelectItem>
              <SelectItem value="sortie">Sorti</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {categoriesDisponibles.length > 0 && (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setFiltreCategorie("all")}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                filtreCategorie === "all"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
              aria-pressed={filtreCategorie === "all"}
            >
              Tous
            </button>
            {categoriesDisponibles.map((categorie) => (
              <button
                key={categorie}
                type="button"
                onClick={() => setFiltreCategorie(categorie)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  filtreCategorie === categorie
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
                aria-pressed={filtreCategorie === categorie}
              >
                {categorie}
              </button>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="tabular-nums">
            {materielsFiltres.length} matériau(s) affiché(s)
            {materielsFiltres.length !== materialsDisponibles.length
              ? ` sur ${materialsDisponibles.length} au total`
              : ""}
          </span>
          <span className="flex items-center gap-3">
            {messageErreur ? (
              <span className="text-destructive">{messageErreur}</span>
            ) : (
              <span className="tabular-nums">
                {isRefreshing
                  ? "Synchronisation…"
                  : derniereSync
                    ? `Stock serveur — ${new Date(
                        derniereSync
                      ).toLocaleTimeString("fr-FR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}`
                    : "Stock serveur"}
              </span>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-7 gap-1 px-2 text-xs text-muted-foreground"
              onClick={onRefresh}
              title="Rafraîchir le stock"
            >
              <RefreshCw
                className={`h-3 w-3 ${isRefreshing ? "animate-spin" : ""}`}
              />
              Rafraîchir
            </Button>
          </span>
        </div>
      </div>

      {/* Grille de cartes */}
      {materialsDisponibles.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border py-14 text-center">
          <Package className="h-8 w-8 text-muted-foreground/60" />
          <p className="text-sm font-medium">Aucun matériau en stock</p>
          <p className="text-xs text-muted-foreground">
            Le stock réel est vide ou le serveur est injoignable.
          </p>
        </div>
      ) : materielsFiltres.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border py-14 text-center">
          <Search className="h-8 w-8 text-muted-foreground/60" />
          <div>
            <p className="text-sm font-medium">
              Aucun matériel ne correspond à votre recherche.
            </p>
            <p className="text-xs text-muted-foreground">
              Essayez un autre terme ou réinitialisez les filtres.
            </p>
          </div>
          {filtreActif && (
            <Button variant="outline" size="sm" onClick={reinitialiser}>
              Réinitialiser les filtres
            </Button>
          )}
        </div>
      ) : (
        <div
          className="grid gap-4"
          style={{
            gridTemplateColumns:
              "repeat(auto-fill, minmax(min(100%, 310px), 1fr))",
          }}
        >
          {materielsPage.map((material) => (
            <CarteMateriel
              key={material.documentId}
              material={material}
              onAjouter={onAjouter}
              onDetails={onDetails}
            />
          ))}
        </div>
      )}

      {/* Pagination — 6 matériels par page */}
      {materielsFiltres.length > TAILLE_PAGE && (
        <div className="flex flex-col items-center justify-between gap-3 border-t border-border pt-3 sm:flex-row">
          <p className="text-xs text-muted-foreground tabular-nums">
            {premierIndex + 1}–
            {Math.min(premierIndex + TAILLE_PAGE, materielsFiltres.length)} sur{" "}
            {materielsFiltres.length} matériel(s)
          </p>
          <div className="flex flex-wrap items-center justify-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1 px-2.5 text-xs"
              onClick={() => setPage(pageCourante - 1)}
              disabled={pageCourante === 1}
              aria-label="Page précédente"
              title="Page précédente"
            >
              <ChevronLeft className="h-4 w-4" />
              Précédent
            </Button>
            {Array.from({ length: nbPages }, (_, index) => index + 1).map(
              (numero) => (
                <Button
                  key={numero}
                  variant={numero === pageCourante ? "default" : "outline"}
                  size="sm"
                  className="h-8 min-w-8 px-2 text-xs tabular-nums"
                  onClick={() => setPage(numero)}
                  aria-label={`Page ${numero}`}
                  aria-current={numero === pageCourante ? "page" : undefined}
                >
                  {numero}
                </Button>
              )
            )}
            <Button
              variant="outline"
              size="sm"
              className="h-8 gap-1 px-2.5 text-xs"
              onClick={() => setPage(pageCourante + 1)}
              disabled={pageCourante === nbPages}
              aria-label="Page suivante"
              title="Page suivante"
            >
              Suivant
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
