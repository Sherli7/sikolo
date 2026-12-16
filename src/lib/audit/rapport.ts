import { NATURES, NIVEAUX, type Nature, type Niveau } from "./constantes";
import type { Critere } from "./grille";
import { ordonnerPlan, type ActionListee } from "./plan-action";
import { classerRecommandations, type Intensite } from "./recommandations";

/** Plafond de figures en annexe (taille de l'aperçu sous le plafond de réponse de l'hébergeur). */
export const FIGURES_MAX = 20;

export type PointVerification = { code: "synthese" | "observation" | "recommandation" | "actions" | "figures"; ok: boolean; details?: string[] };

/** Liste de vérification avant version finale, dans l'ordre d'affichage. */
export function verifierRapport(e: { synthese: string; nbObservations: number; recommandations: { intitule: string; nbActions: number }[]; nbFigures: number }): PointVerification[] {
  const sansAction = e.recommandations.filter((r) => r.nbActions === 0).map((r) => r.intitule);
  return [
    { code: "synthese", ok: e.synthese.trim() !== "" },
    { code: "observation", ok: e.nbObservations > 0 },
    { code: "recommandation", ok: e.recommandations.length > 0 },
    { code: "actions", ok: sansAction.length === 0, ...(sansAction.length ? { details: sansAction } : {}) },
    { code: "figures", ok: e.nbFigures <= FIGURES_MAX },
  ];
}

export const rapportComplet = (points: PointVerification[]) => points.every((p) => p.ok);

export type CaptureRapport = { id: string; legende: string; capture_le: string; chemin: string };

export type DonneesRapport = {
  mission: { titre: string; institution: string; sigle?: string; consultant: string | null };
  redaction: { contexte: string; synthese: string; conclusion: string };
  criteres: Critere[];
  /** Observations de la mission ; `captures` ne contient que les captures retenues en annexe. */
  observations: { id: string; niveau: Niveau; critere_id: string | null; observe_le: string; nature: Nature; support: string; constat: string; created_at: string; captures: CaptureRapport[] }[];
  recommandations: { id: string; intitule: string; description: string; effet_attendu: Intensite; effort: Intensite; depend_direction: boolean; created_at: string; observations: string[] }[];
  actions: ActionListee[];
};

/**
 * Aperçu : ne garde que les `max` premières captures retenues, dans l'ordre où elles deviendront des figures
 * (niveau, critère, date d'observation, date de capture). Les données sont rendues inchangées sous le plafond.
 */
export function limiterFigures(d: DonneesRapport, max: number): DonneesRapport {
  const gardees = new Set(assemblerRapport(d).figures.slice(0, max).map((f) => f.captureId));
  if (gardees.size === d.observations.reduce((n, o) => n + o.captures.length, 0)) return d;
  return { ...d, observations: d.observations.map((o) => ({ ...o, captures: o.captures.filter((c) => gardees.has(c.id)) })) };
}

export type ConstatRapport = { id: string; date: string; support: string; nature: Nature; constat: string; figures: number[] };
export type RecommandationRapport = { intitule: string; description: string; effet: Intensite; effort: Intensite; constats: { niveau: Niveau; date: string }[] };
export type FigureRapport = { numero: number; observationId: string; captureId: string; chemin: string; legende: string; capture_le: string; support: string; niveau: Niveau };

export type ModeleRapport = {
  mission: DonneesRapport["mission"];
  redaction: DonneesRapport["redaction"];
  periode: { debut: string; fin: string } | null;
  totalObservations: number;
  comptages: Record<Niveau, Record<Nature, number>>;
  supports: string[];
  niveaux: Record<Niveau, { criteres: { libelle: string; observations: ConstatRapport[] }[]; autres: ConstatRapport[]; nonObserves: string[] }>;
  recommandations: { seul: RecommandationRapport[]; direction: RecommandationRapport[] };
  plan: { recommandation: string; intitule: string; responsable: string; echeance: string; indicateur: string }[];
  figures: FigureRapport[];
};

type Obs = DonneesRapport["observations"][number];
const chronologique = (x: Obs, y: Obs) => x.observe_le.localeCompare(y.observe_le) || x.created_at.localeCompare(y.created_at);
const parCapture = (x: CaptureRapport, y: CaptureRapport) => x.capture_le.localeCompare(y.capture_le) || x.id.localeCompare(y.id);

/** Données du rapport mises en ordre : constats par niveau et par critère, figures numérotées dans l'ordre d'apparition. */
export function assemblerRapport(d: DonneesRapport): ModeleRapport {
  const figures: FigureRapport[] = [];
  const constat = (o: Obs): ConstatRapport => ({
    id: o.id,
    date: o.observe_le,
    support: o.support,
    nature: o.nature,
    constat: o.constat,
    figures: [...o.captures].sort(parCapture).map((c) => {
      const numero = figures.length + 1;
      figures.push({ numero, observationId: o.id, captureId: c.id, chemin: c.chemin, legende: c.legende, capture_le: c.capture_le, support: o.support, niveau: o.niveau });
      return numero;
    }),
  });

  const connus = new Set(d.criteres.map((c) => c.id));
  const niveaux = {} as ModeleRapport["niveaux"];
  const comptages = {} as ModeleRapport["comptages"];
  for (const niveau of NIVEAUX) {
    const duNiveau = d.observations.filter((o) => o.niveau === niveau).sort(chronologique);
    const criteres = d.criteres.filter((c) => c.niveau === niveau).sort((x, y) => x.ordre - y.ordre);
    niveaux[niveau] = {
      criteres: criteres
        .map((c) => ({ critere: c, obs: duNiveau.filter((o) => o.critere_id === c.id) }))
        .filter((g) => g.obs.length > 0)
        .map((g) => ({ libelle: g.critere.libelle, observations: g.obs.map(constat) })),
      autres: duNiveau.filter((o) => !o.critere_id || !connus.has(o.critere_id)).map(constat),
      nonObserves: criteres.filter((c) => c.actif && !duNiveau.some((o) => o.critere_id === c.id)).map((c) => c.libelle),
    };
    comptages[niveau] = Object.fromEntries(NATURES.map((n) => [n, duNiveau.filter((o) => o.nature === n).length])) as Record<Nature, number>;
  }

  const dates = d.observations.map((o) => o.observe_le).sort();
  const parId = new Map(d.observations.map((o) => [o.id, o]));
  const versRapport = (r: DonneesRapport["recommandations"][number]): RecommandationRapport => ({
    intitule: r.intitule,
    description: r.description,
    effet: r.effet_attendu,
    effort: r.effort,
    constats: r.observations
      .map((id) => parId.get(id))
      .filter((o): o is Obs => o !== undefined)
      .sort((x, y) => x.niveau - y.niveau || chronologique(x, y))
      .map((o) => ({ niveau: o.niveau, date: o.observe_le })),
  });
  const { seul, direction } = classerRecommandations(d.recommandations);

  return {
    mission: d.mission,
    redaction: d.redaction,
    periode: dates.length ? { debut: dates[0], fin: dates[dates.length - 1] } : null,
    totalObservations: d.observations.length,
    comptages,
    supports: [...new Set(d.observations.map((o) => o.support.trim()).filter(Boolean))].sort((x, y) => x.localeCompare(y, "fr")),
    niveaux,
    recommandations: { seul: seul.map(versRapport), direction: direction.map(versRapport) },
    plan: ordonnerPlan(d.recommandations, d.actions).map(({ recommandation, action }) => ({
      recommandation: recommandation.intitule,
      intitule: action.intitule,
      responsable: action.responsable,
      echeance: action.echeance,
      indicateur: action.indicateur,
    })),
    figures,
  };
}

/** Téléchargement d'une capture : fichier absent (le stockage répond 400 ou 404) ou panne passagère du stockage. */
export function etatTelechargement(erreur: { status?: number } | null): "ok" | "manquante" | "indisponible" {
  if (!erreur) return "ok";
  return erreur.status === 400 || erreur.status === 404 ? "manquante" : "indisponible";
}

/** Figures en cause, par numéro croissant, avec leur légende quand elle existe : « 3, 7 « Page d’accueil » ». */
export function designerFigures(figures: { numero: number; legende: string }[]): string {
  return [...figures]
    .sort((a, b) => a.numero - b.numero)
    .map((f) => (f.legende.trim() ? `${f.numero} « ${f.legende.trim()} »` : String(f.numero)))
    .join(", ");
}
