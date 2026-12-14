import { NIVEAUX, type Nature, type Niveau } from "./constantes";

export type Critere = { id: string; niveau: Niveau; code: string; libelle: string; aide: string; ordre: number; actif: boolean };

export type PieceListee = { id: string; chemin_stockage: string; legende: string; capture_le: string };

export type ObservationListee = {
  id: string;
  niveau: Niveau;
  critere_id: string | null;
  observe_le: string;
  nature: Nature;
  support: string;
  constat: string;
  created_at: string;
  pieces: PieceListee[];
};

export type GroupeNiveau = {
  criteres: { critere: Critere; observations: ObservationListee[] }[];
  horsGrille: ObservationListee[];
};

/** Plus récente d'abord : date d'observation, puis date de saisie. */
const plusRecente = (x: ObservationListee, y: ObservationListee) =>
  y.observe_le.localeCompare(x.observe_le) || y.created_at.localeCompare(x.created_at);

/**
 * Observations rangées par niveau puis par critère (ordre de la grille). Un critère désactivé n'apparaît
 * que s'il porte déjà des observations ; une observation sans critère (ou de critère inconnu) va « hors grille ».
 */
export function regrouperParNiveau(criteres: Critere[], observations: ObservationListee[]): Record<Niveau, GroupeNiveau> {
  const connus = new Set(criteres.map((c) => c.id));
  const resultat = {} as Record<Niveau, GroupeNiveau>;
  for (const niveau of NIVEAUX) {
    const duNiveau = observations.filter((o) => o.niveau === niveau);
    resultat[niveau] = {
      criteres: criteres
        .filter((c) => c.niveau === niveau)
        .sort((x, y) => x.ordre - y.ordre)
        .map((critere) => ({ critere, observations: duNiveau.filter((o) => o.critere_id === critere.id).sort(plusRecente) }))
        .filter((g) => g.critere.actif || g.observations.length > 0),
      horsGrille: duNiveau.filter((o) => !o.critere_id || !connus.has(o.critere_id)).sort(plusRecente),
    };
  }
  return resultat;
}
