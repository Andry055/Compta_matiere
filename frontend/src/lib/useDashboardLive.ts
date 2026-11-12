import { useCallback, useEffect, useRef, useState } from "react"
import {
  fetchEntreesDetail,
  fetchFournisseurs,
  fetchSorties,
  type EntreeRecord,
  type SortieRecord,
} from "./api"
import { fetchDemandes, type DemandeRecord } from "./demandes"
import type { ActivityItem } from "./movements"

/**
 * Données du tableau de bord lues sur le backend Strapi.
 *
 * Sources :
 *  - GET /api/entrees      (entrées + lignes)   → indicateurs du journal
 *  - GET /api/sorties      (ordres de sortie)   → activité récente
 *  - GET /api/demandes     (demandes, si le rôle y a accès) → activité récente
 *  - GET /api/fournisseurs (référentiel)        → indicateur Fournisseurs
 *
 * Aucune valeur de démonstration : un échec réseau laisse les listes vides et
 * remonte un message, il ne substitue pas de chiffres fictifs.
 */
export interface DashboardLive {
  entrees: EntreeRecord[]
  sorties: SortieRecord[]
  demandes: DemandeRecord[]
  /** Nombre de fournisseurs au référentiel, `null` tant que non chargé. */
  nbFournisseurs: number | null
  isLoading: boolean
  isRefreshing: boolean
  messageErreur: string | null
  refresh: () => Promise<void>
}

export function useDashboardLive(enabled = true): DashboardLive {
  const [entrees, setEntrees] = useState<EntreeRecord[]>([])
  const [sorties, setSorties] = useState<SortieRecord[]>([])
  const [demandes, setDemandes] = useState<DemandeRecord[]>([])
  const [nbFournisseurs, setNbFournisseurs] = useState<number | null>(null)
  const [isLoading, setIsLoading] = useState(enabled)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [messageErreur, setMessageErreur] = useState<string | null>(null)

  const monteRef = useRef(true)
  const enCoursRef = useRef(false)

  const charger = useCallback(async () => {
    if (!enabled || enCoursRef.current) return
    enCoursRef.current = true
    setIsRefreshing(true)

    try {
      const [resultatEntrees, sortiesServeur, demandesServeur, fournisseurs] =
        await Promise.all([
          fetchEntreesDetail(),
          fetchSorties(),
          fetchDemandes(),
          fetchFournisseurs(),
        ])
      if (!monteRef.current) return

      setEntrees(resultatEntrees.ok ? resultatEntrees.entrees : [])
      setSorties(sortiesServeur ?? [])
      setDemandes(demandesServeur ?? [])
      setNbFournisseurs(fournisseurs.length)
      setMessageErreur(
        resultatEntrees.ok
          ? null
          : "Indicateurs momentanément indisponibles (serveur injoignable ou accès restreint au journal)."
      )
    } catch {
      if (monteRef.current) {
        setMessageErreur(
          "Indicateurs momentanément indisponibles (serveur injoignable)."
        )
      }
    } finally {
      if (monteRef.current) {
        setIsLoading(false)
        setIsRefreshing(false)
      }
      enCoursRef.current = false
    }
  }, [enabled])

  useEffect(() => {
    monteRef.current = true
    void charger()
    return () => {
      monteRef.current = false
    }
  }, [charger])

  return {
    entrees,
    sorties,
    demandes,
    nbFournisseurs,
    isLoading,
    isRefreshing,
    messageErreur,
    refresh: charger,
  }
}

// ---------------------------------------------------------------------------
// Activité récente : consolidation des données réellement en base
// ---------------------------------------------------------------------------

/** Date de référence d'une activité : chaîne vide si la date est absente. */
function dateOuVide(valeur: string | undefined | null): string {
  return (valeur ?? "").slice(0, 10)
}

/**
 * Construit le fil d'activité du tableau de bord à partir des entrées, sorties
 * et demandes lues sur le serveur (plus aucune donnée de démonstration).
 */
export function construireActiviteRecente(
  entrees: EntreeRecord[],
  sorties: SortieRecord[],
  demandes: DemandeRecord[],
  limite = 8
): ActivityItem[] {
  const items: ActivityItem[] = []

  entrees.forEach((entree) => {
    items.push({
      date: dateOuVide(entree.dateEntree),
      label: "Nouvelle entrée enregistrée",
      detail: `${entree.materiel || entree.reference} — ${
        entree.fournisseur || "fournisseur non renseigné"
      }`,
      type: "entree",
    })
  })

  sorties.forEach((sortie) => {
    if (sortie.statut === "Sortie effectuée") {
      items.push({
        date: dateOuVide(sortie.dateSortie),
        label: "Sortie effectuée",
        detail: `${sortie.materiel} — ${sortie.beneficiaire}`,
        type: "sortie",
      })
    } else if (sortie.statut === "Validée" || sortie.statut === "En préparation") {
      items.push({
        date: dateOuVide(sortie.dateSortie),
        label: "Matériel préparé",
        detail: `${sortie.reference} — ${sortie.quantite} unité(s)`,
        type: "preparation",
      })
    }
  })

  demandes.forEach((demande) => {
    const premierMateriel = demande.lignes?.[0]?.materiel ?? ""
    items.push({
      date: dateOuVide(demande.date || demande.dateEnvoi),
      label: "Demande créée",
      detail: `${demande.reference} — ${premierMateriel} (${demande.direction})`,
      type: "demande",
    })
    if (demande.statut === "Validée") {
      items.push({
        date: dateOuVide(demande.dateValidation || demande.date),
        label: "Demande validée",
        detail: `${demande.reference} — validée par ${
          demande.validePar || "le responsable"
        }`,
        type: "validation",
      })
    }
  })

  return items
    .filter((item) => item.date !== "")
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))
    .slice(0, limite)
}

// ---------------------------------------------------------------------------
// Indicateurs dérivés
// ---------------------------------------------------------------------------

/** Préfixe AAAA-MM du mois courant, dans le fuseau local. */
export function moisCourant(depuis = new Date()): string {
  return `${depuis.getFullYear()}-${String(depuis.getMonth() + 1).padStart(2, "0")}`
}

/** Une entrée appartient-elle au mois AAAA-MM demandé ? */
export function entreeDuMois(entree: EntreeRecord, mois: string): boolean {
  return (entree.dateEntree ?? "").slice(0, 7) === mois
}
