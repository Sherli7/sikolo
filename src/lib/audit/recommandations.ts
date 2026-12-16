import { z } from "zod";
import type { Nature, Niveau } from "./constantes";

/** Effet attendu et effort demandé d'une recommandation. */
export const NIVEAUX_EFFET = ["faible", "moyen", "fort"] as const;
export type Intensite = (typeof NIVEAUX_EFFET)[number];

export type RecommandationListee = {
  id: string;
  intitule: string;
  description: string;
  effet_attendu: Intensite;
  effort: Intensite;
  depend_direction: boolean;
  created_at: string;
  observations: { id: string; niveau: Niveau; observe_le: string; nature: Nature; constat: string }[];
};

type Classable = Pick<RecommandationListee, "id" | "effet_attendu" | "effort" | "depend_direction" | "created_at">;

const RANG_EFFET: Record<Intensite, number> = { fort: 0, moyen: 1, faible: 2 };
const RANG_EFFORT: Record<Intensite, number> = { faible: 0, moyen: 1, fort: 2 };

/** Microsecondes au-delà de la milliseconde (la base les garde, Date.parse les perd) : « .123456 » → 456. */
const microsecondes = (instant: string) => Number((/\.(\d+)/.exec(instant)?.[1] ?? "").padEnd(6, "0").slice(3, 6));

/**
 * Classement de la méthode : les actions que le service conduit seul passent avant celles qui demandent
 * une décision de la direction ; dans chaque groupe, l'effet le plus fort, puis l'effort le plus faible,
 * puis la plus ancienne (instants comparés à la microseconde, puis identifiant, comme client_plan). Pas de classement manuel.
 */
export function classerRecommandations<T extends Classable>(liste: T[]): { seul: T[]; direction: T[] } {
  const ordre = (x: T, y: T) =>
    RANG_EFFET[x.effet_attendu] - RANG_EFFET[y.effet_attendu] ||
    RANG_EFFORT[x.effort] - RANG_EFFORT[y.effort] ||
    Date.parse(x.created_at) - Date.parse(y.created_at) ||
    microsecondes(x.created_at) - microsecondes(y.created_at) ||
    (x.id < y.id ? -1 : x.id > y.id ? 1 : 0);
  const triee = [...liste].sort(ordre);
  return { seul: triee.filter((r) => !r.depend_direction), direction: triee.filter((r) => r.depend_direction) };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const schemaRecommandation = z.object({
  intitule: z.string().trim().min(2).max(200),
  description: z.string().trim().max(4000).default(""),
  effet_attendu: z.enum(NIVEAUX_EFFET),
  effort: z.enum(NIVEAUX_EFFET),
  depend_direction: z
    .string()
    .optional()
    .transform((v) => v === "on"),
  observations: z.array(z.string().regex(UUID)).max(500).default([]),
});

/** Début d'un constat, coupé à une frontière de mot (« … » ajouté s'il est coupé). */
export function extrait(constat: string, max = 120): string {
  const texte = constat.trim();
  if (texte.length <= max) return texte;
  const coupe = texte.slice(0, max);
  const espace = coupe.lastIndexOf(" ");
  return `${(espace > 0 ? coupe.slice(0, espace) : coupe).trimEnd()}…`;
}
