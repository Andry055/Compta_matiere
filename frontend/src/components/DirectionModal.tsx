import React, { useState, useEffect } from "react";
import {
  Building2,
  X,
  Save,
  User,
  Mail,
  MapPin,
  FileText,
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

interface DirectionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (direction: Partial<Direction>) => void | Promise<void>;
  direction?: Direction | null; // Pour l'édition
  mode: "create" | "edit";
}

export function DirectionModal({
  isOpen,
  onClose,
  onSave,
  direction,
  mode,
}: DirectionModalProps) {
  const [formData, setFormData] = useState({
    name: "",
    director: "",
    directorEmail: "",
    description: "",
    location: "",
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (direction && mode === "edit") {
      setFormData({
        name: direction.name,
        director: direction.director,
        directorEmail: direction.directorEmail,
        description: direction.description,
        location: direction.location,
      });
    } else {
      // Reset form for create mode
      setFormData({
        name: "",
        director: "",
        directorEmail: "",
        description: "",
        location: "",
      });
    }
    setErrors({});
  }, [direction, mode, isOpen]);

  const validateForm = () => {
    const newErrors: Record<string, string> = {};

    if (!formData.name.trim()) {
      newErrors.name = "Le nom de la direction est requis";
    }
    if (!formData.director.trim()) {
      newErrors.director = "Le nom du directeur est requis";
    }
    if (!formData.directorEmail.trim()) {
      newErrors.directorEmail = "L'email du directeur est requis";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.directorEmail)) {
      newErrors.directorEmail = "Format d'email invalide";
    }
    if (!formData.description.trim()) {
      newErrors.description = "La description est requise";
    }
    if (!formData.location.trim()) {
      newErrors.location = "La localisation est requise";
    }

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateForm()) return;

    setIsSaving(true);
    try {
      const directionData: Partial<Direction> = { ...formData };

      if (mode === "edit" && direction) {
        directionData.id = direction.id;
      }

      // Écriture réelle en base : on attend la réponse avant de fermer la
      // modale (une erreur laisse le formulaire ouvert).
      await onSave(directionData);
      onClose();
    } catch (error) {
      console.error("Error saving direction:", error);
    } finally {
      setIsSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
      <div className="cm-modal border bg-popover rounded-xl w-full max-w-3xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-border bg-muted/30 shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center w-10 h-10 bg-primary/10 rounded-lg">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="text-xl font-semibold text-card-foreground">
                {mode === "edit" ? "Modifier la Direction" : "Nouvelle Direction"}
              </h3>
              <p className="text-sm text-muted-foreground">
                {mode === "edit" 
                  ? "Modifier les informations de la direction" 
                  : "Créer une nouvelle direction dans l'organigramme"
                }
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-muted-foreground hover:text-foreground transition-colors p-2 hover:bg-muted rounded-lg"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto min-h-0">
          <form id="direction-form" onSubmit={handleSubmit} className="p-6 space-y-6">
            {/* Direction Details */}
            <div className="space-y-4">
              <h4 className="text-lg font-medium text-card-foreground flex items-center gap-2">
                <Building2 className="h-4 w-4" />
                Informations de la Direction
              </h4>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-card-foreground">
                    Nom de la Direction *
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full px-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
                    placeholder="ex: Direction des Ressources Humaines"
                  />
                  {errors.name && (
                    <p className="text-xs text-destructive">{errors.name}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-card-foreground">
                    Localisation *
                  </label>
                  <div className="relative">
                    <MapPin className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <input
                      type="text"
                      value={formData.location}
                      onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                      className="w-full pl-10 pr-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
                      placeholder="ex: Bâtiment Principal - 2ème étage"
                    />
                  </div>
                  {errors.location && (
                    <p className="text-xs text-destructive">{errors.location}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-card-foreground">
                    Directeur *
                  </label>
                  <div className="relative">
                    <User className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <input
                      type="text"
                      value={formData.director}
                      onChange={(e) => setFormData({ ...formData, director: e.target.value })}
                      className="w-full pl-10 pr-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
                      placeholder="ex: Dr. RAZAFY Jean Pierre"
                    />
                  </div>
                  {errors.director && (
                    <p className="text-xs text-destructive">{errors.director}</p>
                  )}
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-card-foreground">
                    Email du Directeur *
                  </label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                    <input
                      type="email"
                      value={formData.directorEmail}
                      onChange={(e) => setFormData({ ...formData, directorEmail: e.target.value })}
                      className="w-full pl-10 pr-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring focus:border-transparent transition-colors"
                      placeholder="directeur@ministere.gov.mg"
                    />
                  </div>
                  {errors.directorEmail && (
                    <p className="text-xs text-destructive">{errors.directorEmail}</p>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-card-foreground">
                  Description *
                </label>
                <div className="relative">
                  <FileText className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                    className="w-full pl-10 pr-3 py-2 border border-border rounded-lg bg-background focus:ring-2 focus:ring-ring focus:border-transparent transition-colors resize-none"
                    placeholder="Description des missions et responsabilités de la direction"
                  />
                </div>
                {errors.description && (
                  <p className="text-xs text-destructive">{errors.description}</p>
                )}
              </div>
            </div>

          </form>
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-6 border-t border-border bg-muted/30 shrink-0">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-4 py-2 text-sm text-muted-foreground hover:text-foreground border border-border rounded-lg hover:bg-muted transition-colors disabled:opacity-50"
          >
            Annuler
          </button>
          <button
            type="submit"
            form="direction-form"
            disabled={isSaving}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isSaving ? (
              <div className="w-4 h-4 border-2 border-primary-foreground/30 border-t-primary-foreground rounded-full animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {isSaving 
              ? "Enregistrement..." 
              : mode === "edit" 
                ? "Modifier" 
                : "Créer la Direction"
            }
          </button>
        </div>
      </div>
    </div>
  );
}