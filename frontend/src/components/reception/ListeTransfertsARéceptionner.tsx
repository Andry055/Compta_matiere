import React from "react";
import { Card } from "../ui/card";
import { Button } from "../ui/button";
import {
  ArrowLeftRight,
  CheckCircle2,
  Calendar,
  MapPin,
  Package,
  Plus,
  RefreshCw,
} from "lucide-react";
import { directionDestinataireDe, type TransfertRecord } from "@/lib/transferts";

interface ListeTransfertsARéceptionnerProps {
  transferts: TransfertRecord[];
  user?: { role?: string };
  /** Référence du transfert en cours de réception (bouton désactivé). */
  enCours?: string | null;
  onRecevoir: (transfert: TransfertRecord) => void;
}

/**
 * Transferts inter-directions VALIDÉS (3/3 signatures) qui arrivent dans la
 * direction de l'utilisateur et n'ont pas encore été réceptionnés.
 *
 * Le transfert met déjà à jour le stock à sa validation : la réception
 * physique ne fait qu'enregistrer la confirmation d'arrivée par la direction
 * destinataire.
 */
export function ListeTransfertsARéceptionner({
  transferts,
  user,
  enCours,
  onRecevoir,
}: ListeTransfertsARéceptionnerProps) {
  if (transferts.length === 0) return null;

  const peutRecevoir = user?.role === "depositaire" || user?.role === "demandeur";

  return (
    <section className="msc-list" role="list" aria-label="Transferts entrants à réceptionner">
      <header className="msc-card__header" style={{ paddingBottom: 0 }}>
        <div className="msc-card__title-row">
          <h3 className="msc-card__reference">
            <ArrowLeftRight className="w-4 h-4 inline mr-2" aria-hidden="true" />
            Transferts entrants ({transferts.length})
          </h3>
          <p className="msc-card__meta">
            Transferts validés destinés à votre direction, à réceptionner.
          </p>
        </div>
      </header>

      {transferts.map((transfert) => (
        <Card key={transfert.id} className="msc-card">
          <div className="msc-card__header">
            <div className="msc-card__title-row">
              <h3 className="msc-card__reference">{transfert.reference}</h3>
              <p className="msc-card__meta">
                {transfert.materiel} • Transfert inter-directions
              </p>
            </div>
            <div className="msc-card__badges">
              <span className="msc-badge msc-badge--success">
                <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                3 signatures OK
              </span>
            </div>
          </div>
          <div className="msc-card__body">
            <div className="msc-grid">
              <div className="msc-field">
                <span className="msc-field__label">
                  <MapPin className="w-3 h-3 inline mr-1" aria-hidden="true" />
                  Direction d'origine
                </span>
                <span className="msc-field__value msc-field__value--muted">
                  {transfert.direction || "—"}
                </span>
              </div>
              <div className="msc-field">
                <span className="msc-field__label">
                  <MapPin className="w-3 h-3 inline mr-1" aria-hidden="true" />
                  Direction destinataire
                </span>
                <span className="msc-field__value msc-field__value--muted">
                  {directionDestinataireDe(transfert) || "—"}
                </span>
              </div>
              <div className="msc-field">
                <span className="msc-field__label">Service d'origine</span>
                <span className="msc-field__value msc-field__value--muted">
                  {transfert.serviceSource || "—"}
                </span>
              </div>
              <div className="msc-field">
                <span className="msc-field__label">
                  <Package className="w-3 h-3 inline mr-1" aria-hidden="true" />
                  Quantité prévue
                </span>
                <span className="msc-field__value msc-field__value--primary">
                  {transfert.quantite} unité(s)
                </span>
              </div>
              <div className="msc-field">
                <span className="msc-field__label">
                  <Calendar className="w-3 h-3 inline mr-1" aria-hidden="true" />
                  Date du transfert
                </span>
                <span className="msc-field__value msc-field__value--muted">
                  {new Date(transfert.date).toLocaleDateString("fr-FR")}
                </span>
              </div>
              <div className="msc-field">
                <span className="msc-field__label">Créé par</span>
                <span className="msc-field__value msc-field__value--muted">
                  {transfert.createur || "—"}
                </span>
              </div>
            </div>

            <div className="msc-card__actions">
              {peutRecevoir ? (
                <Button
                  onClick={() => onRecevoir(transfert)}
                  size="sm"
                  disabled={enCours === transfert.id}
                  className="msc-btn msc-btn--primary msc-btn--sm"
                >
                  {enCours === transfert.id ? (
                    <RefreshCw className="msc-btn__icon animate-spin" aria-hidden="true" />
                  ) : (
                    <Plus className="msc-btn__icon" aria-hidden="true" />
                  )}
                  Réceptionner
                </Button>
              ) : (
                <Button
                  disabled
                  variant="outline"
                  size="sm"
                  className="msc-btn msc-btn--outline msc-btn--sm opacity-50 cursor-not-allowed"
                >
                  <Plus className="msc-btn__icon" aria-hidden="true" /> Réceptionner (dépositaire)
                </Button>
              )}
            </div>
          </div>
        </Card>
      ))}
    </section>
  );
}
