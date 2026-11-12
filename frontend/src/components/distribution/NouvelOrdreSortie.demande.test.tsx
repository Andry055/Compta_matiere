// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import React from "react";
import { NouvelOrdreSortie } from "./NouvelOrdreSortie";

const mockDemandes = [
  { documentId: "doc-dem-1", reference: "DEM-2026-001", statut: "approuvee" },
];

let mockDemandesPourLiaison: any[] | null = [];
let mockDemandesDetail: any = { ok: true, demandes: [] };
let payloadCapture: any = null;

vi.mock("@/lib/demandes", () => ({
  fetchDemandesPourLiaison: vi.fn(async () => mockDemandesPourLiaison),
  fetchDemandesDetail: vi.fn(async () => mockDemandesDetail),
}));

vi.mock("@/lib/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/api")>();
  return {
    ...actual,
    fetchDirections: vi.fn(async () => [{ documentId: "dir-1", nom: "Direction Info" }]),
    fetchServices: vi.fn(async () => [{ documentId: "ser-1", nom: "Service Dev", directionId: "dir-1" }]),
    creerSortie: vi.fn(async (payload) => {
      payloadCapture = payload;
      return { reference: "SOR-2026-999" };
    }),
  };
});

vi.mock("@/lib/useMaterialsLive", () => ({
  useMaterialsLive: () => ({
    materials: [
      { documentId: "mat-1", designation: "Ecran 27 pouces", quantiteStock: 5, valeurUnitaire: 50000 },
    ],
    isLoading: false,
    refresh: vi.fn(),
  }),
}));

afterEach(() => {
  cleanup();
  payloadCapture = null;
  mockDemandesDetail = { ok: true, demandes: [] };
});

describe("NouvelOrdreSortie — Demande liée facultative", () => {
  it("laisse modifiable un nouvel ordre créé sans demande préremplie", async () => {
    mockDemandesPourLiaison = mockDemandes;
    render(
      <NouvelOrdreSortie
        userRole="depositaire"
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    expect((await screen.findByLabelText(/Date de sortie/)).hasAttribute("disabled")).toBe(false);
    expect(screen.getByRole("button", { name: /Ajouter une ligne/i }).hasAttribute("disabled")).toBe(false);
    expect(screen.getByRole("button", { name: /Réinitialiser/i }).hasAttribute("disabled")).toBe(false);
  });

  it("n'envoie pas de nouvel ordre si la demande a déjà un ordre associé", async () => {
    mockDemandesPourLiaison = mockDemandes;
    mockDemandesDetail = {
      ok: true,
      demandes: [
        {
          id: 1,
          documentId: "doc-dem-1",
          reference: "DEM-2026-001",
          date: "2026-11-06",
          lignes: [
            {
              categorie: "Informatique",
              materiel: "Ecran 27 pouces",
              quantite: 1,
              motif: "Test",
              materielDocumentId: "mat-1",
            },
          ],
          priorite: "Normal",
          statut: "Validée",
          direction: "Direction Info",
          service: "Service Dev",
          demandeur: "Test Demandeur",
          sortieDocumentId: "sortie-existante",
          sortieReference: "SOR-2026-007",
        },
      ],
    };
    const onError = vi.fn();

    render(
      <NouvelOrdreSortie
        userRole="depositaire"
        onSuccess={vi.fn()}
        onError={onError}
        initialDemande={{
          id: 1,
          documentId: "doc-dem-1",
          reference: "DEM-2026-001",
          date: "2026-11-06",
          lignes: [
            {
              categorie: "Informatique",
              materiel: "Ecran 27 pouces",
              quantite: 1,
              motif: "Test",
              materielDocumentId: "mat-1",
            },
          ],
          priorite: "Normal",
          statut: "Validée",
          direction: "Direction Info",
          service: "Service Dev",
          demandeur: "Test Demandeur",
        }}
      />
    );

    await waitFor(() =>
      expect((screen.getByLabelText(/Demande liée/) as HTMLInputElement).value).toBe("DEM-2026-001")
    );
    const bouton = screen.getByRole("button", { name: /Créer l'ordre de sortie/i });
    await waitFor(() => expect((bouton as HTMLButtonElement).disabled).toBe(false));
    fireEvent.click(bouton);

    await waitFor(() =>
      expect(onError).toHaveBeenCalledWith(
        expect.stringContaining("SOR-2026-007")
      )
    );
    expect(payloadCapture).toBeNull();
  });

  it("initialise le champ à vide et le désactive si la liste des demandes est vide", async () => {
    mockDemandesPourLiaison = [];
    render(
      <NouvelOrdreSortie
        userRole="depositaire"
        onSuccess={vi.fn()}
        onError={vi.fn()}
      />
    );

    const input = await screen.findByLabelText(/Demande liée \(facultatif\)/);
    expect(input).toBeTruthy();
    expect((input as HTMLInputElement).value).toBe("");
    expect(input.getAttribute("autoComplete")).toBe("off");
    expect(input.getAttribute("name")).toBe("ref_demande_sortie");
    expect((input as HTMLInputElement).disabled).toBe(true);
    expect(await screen.findByText("Aucune demande enregistrée pour le moment")).toBeTruthy();
  });

  it("laisse le champ actif si des demandes existent et valide une création sans demande", async () => {
    mockDemandesPourLiaison = mockDemandes;
    const onSuccess = vi.fn();
    const onError = vi.fn();

    render(
      <NouvelOrdreSortie
        userRole="depositaire"
        onSuccess={onSuccess}
        onError={onError}
        initialMaterial={{
          documentId: "mat-1",
          designation: "Ecran 27 pouces",
          quantiteStock: 5,
          valeurUnitaire: 50000,
        }}
      />
    );

    const input = await screen.findByLabelText(/Demande liée \(facultatif\)/);
    expect((input as HTMLInputElement).disabled).toBe(false);

    // Remplir les champs obligatoires
    fireEvent.change(screen.getByLabelText(/Pièce justificative/), {
      target: { value: "Decision D-2026-01" },
    });
    fireEvent.change(screen.getByLabelText(/Bénéficiaire/), {
      target: { value: "M. Dupont" },
    });

    // Soumettre sans toucher au champ demande
    const submitBtn = screen.getByRole("button", { name: /Créer l'ordre de sortie/ });
    fireEvent.click(submitBtn);

    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("SOR-2026-999"));
    expect(onError).not.toHaveBeenCalled();

    // Vérifier que demande_id n'est absolument pas dans le payload
    expect(payloadCapture).toBeTruthy();
    expect("demande_id" in payloadCapture).toBe(false);
    expect("demande" in payloadCapture).toBe(false);
  });

  it("affiche l'erreur d'écran si une référence saisie ne correspond à rien", async () => {
    mockDemandesPourLiaison = mockDemandes;
    const onSuccess = vi.fn();
    const onError = vi.fn();

    render(
      <NouvelOrdreSortie
        userRole="depositaire"
        onSuccess={onSuccess}
        onError={onError}
        initialMaterial={{
          documentId: "mat-1",
          designation: "Ecran 27 pouces",
          quantiteStock: 5,
          valeurUnitaire: 50000,
        }}
      />
    );

    fireEvent.change(screen.getByLabelText(/Pièce justificative/), {
      target: { value: "Decision D-2026-01" },
    });
    fireEvent.change(screen.getByLabelText(/Bénéficiaire/), {
      target: { value: "M. Dupont" },
    });

    // Saisie d'une demande inconnue
    const input = await screen.findByLabelText(/Demande liée \(facultatif\)/);
    fireEvent.change(input, { target: { value: "DEM-INCONNUE-999" } });

    const submitBtn = screen.getByRole("button", { name: /Créer l'ordre de sortie/ });
    fireEvent.click(submitBtn);

    await waitFor(() => expect(onError).toHaveBeenCalled());
    expect(onError.mock.calls[0][0]).toMatch(/Aucune demande ne correspond/);
    expect(onSuccess).not.toHaveBeenCalled();
    // Le formulaire conserve le brouillon tapé
    expect((input as HTMLInputElement).value).toBe("DEM-INCONNUE-999");
  });
});
