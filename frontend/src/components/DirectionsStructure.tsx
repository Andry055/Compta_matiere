import React from "react";
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Edit,
  Trash2,
  Crown,
} from "lucide-react";

interface Direction {
  id: number;
  name: string;
  director: string;
  directorEmail: string;
  description: string;
  location: string;
  isCurrentAdminDirection?: boolean;
}

interface DirectionsStructureProps {
  directions: Direction[];
  expandedDirection: number | null;
  onDirectionToggle: (directionId: number) => void;
  onEditDirection?: (direction: Direction) => void;
  /** Consultation seule (admin) : aucun bouton d'écriture affiché. */
  readOnly?: boolean;
}

export function DirectionsStructure({
  directions,
  expandedDirection,
  onDirectionToggle,
  onEditDirection,
  readOnly = false,
}: DirectionsStructureProps) {
  return (
    <div className="space-y-4">
      {directions.map((direction) => (
        <div
          key={direction.id}
          className={`cm-panel cm-panel-solid rounded-lg ${
            direction.isCurrentAdminDirection
              ? "ring-2 ring-blue-200 dark:ring-blue-800 bg-blue-50/30 dark:bg-blue-900/10"
              : ""
          }`}
        >
          {/* Direction Header */}
          <div
            className="p-6 cursor-pointer hover:bg-muted/30 transition-colors"
            onClick={() => onDirectionToggle(direction.id)}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="flex items-center gap-2">
                  {expandedDirection === direction.id ? (
                    <ChevronDown className="h-5 w-5 text-muted-foreground" />
                  ) : (
                    <ChevronRight className="h-5 w-5 text-muted-foreground" />
                  )}
                  <div className="relative">
                    <Building2 className="h-6 w-6 text-primary" />
                    {direction.isCurrentAdminDirection && (
                      <Crown className="h-3 w-3 text-yellow-500 absolute -top-1 -right-1" />
                    )}
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-lg text-card-foreground">
                      {direction.name}
                    </h3>
                    {direction.isCurrentAdminDirection && (
                      <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full dark:bg-blue-900/30 dark:text-blue-300">
                        Votre Direction
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {direction.description}
                  </p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Directeur: {direction.director}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-6 text-sm text-muted-foreground">
                {!readOnly && (
                  <div className="flex gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onEditDirection?.(direction);
                      }}
                      className="p-1 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
                      title="Modifier la direction"
                    >
                      <Edit className="h-4 w-4" />
                    </button>
                    <button
                      onClick={(e) => e.stopPropagation()}
                      className="p-1 hover:bg-muted rounded text-muted-foreground hover:text-red-600"
                      title="Supprimer la direction"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Expanded Direction Details */}
          {expandedDirection === direction.id && (
            <div className="border-t border-border">
              <div className="p-6 bg-muted/20">
                <div className="grid gap-6 md:grid-cols-2">
                  <div>
                    <h4 className="text-sm text-muted-foreground mb-2">
                      Directeur
                    </h4>
                    <div className="text-card-foreground">
                      {direction.director}
                    </div>
                    <div className="text-sm text-muted-foreground">
                      {direction.directorEmail}
                    </div>
                  </div>
                  <div>
                    <h4 className="text-sm text-muted-foreground mb-2">
                      Localisation
                    </h4>
                    <div className="text-card-foreground">
                      {direction.location}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      ))}
    </div>
  );
}
