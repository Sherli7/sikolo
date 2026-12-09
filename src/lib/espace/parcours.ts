/** Parcours client en onze étapes et quatre phases (mémoire, figure 19). Libellés dans espace.parcours. */
export const ETAPES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] as const;
export type Etape = (typeof ETAPES)[number];

export const PHASES = ["avant_vente", "engagement", "realisation", "bilan_fidelisation"] as const;
export type Phase = (typeof PHASES)[number];

const BORNES: Record<Phase, [Etape, Etape]> = {
  avant_vente: [1, 5],
  engagement: [6, 7],
  realisation: [8, 9],
  bilan_fidelisation: [10, 11],
};

/** Étape de départ d'une mission issue d'une demande (la prise de contact a eu lieu) ; sans demande : 1. */
export const ETAPE_APRES_CONVERSION: Etape = 2;

export function phaseDeLEtape(e: Etape): Phase {
  return PHASES.find((p) => e >= BORNES[p][0] && e <= BORNES[p][1])!;
}

export function etapesDeLaPhase(p: Phase): Etape[] {
  return ETAPES.filter((e) => e >= BORNES[p][0] && e <= BORNES[p][1]);
}

export function estEtape(n: number): n is Etape {
  return (ETAPES as readonly number[]).includes(n);
}

export const ETATS_MISSION = ["en_cours", "terminee", "abandonnee"] as const;
export type EtatMission = (typeof ETATS_MISSION)[number];

export const TYPES_INSTITUTION = ["universite", "institut", "grande_ecole", "centre_recherche", "autre"] as const;
export type TypeInstitution = (typeof TYPES_INSTITUTION)[number];

export const FORMULES = ["diagnostic", "structuration", "accompagnement", "ia-responsable", "transformation"] as const;
export type Formule = (typeof FORMULES)[number];
