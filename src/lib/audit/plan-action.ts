import { z } from "zod";
import { classerRecommandations, type RecommandationListee } from "./recommandations";

export const STATUTS_ACTION = ["a_faire", "en_cours", "faite", "abandonnee"] as const;
export type StatutAction = (typeof STATUTS_ACTION)[number];

export type ActionListee = {
  id: string;
  recommandation_id: string;
  intitule: string;
  responsable: string;
  echeance: string;
  indicateur: string;
  statut: StatutAction;
  created_at: string;
};

/** Responsable, échéance et indicateur sont exigés dès la saisie (la méthode les demande pour chaque action). */
export const schemaAction = z.object({
  intitule: z.string().trim().min(2).max(300),
  responsable: z.string().trim().min(2).max(200),
  echeance: z.iso.date(),
  indicateur: z.string().trim().min(2).max(500),
  statut: z.enum(STATUTS_ACTION).default("a_faire"),
});

/** En modification, le statut est exigé : une requête sans statut ne remet pas l'action « À faire ». */
export const schemaModificationAction = schemaAction.extend({ statut: z.enum(STATUTS_ACTION) });

/** Échéance passée (avant le jour donné, au format AAAA-MM-JJ) sur une action ni faite ni abandonnée. */
export function estEnRetard(action: Pick<ActionListee, "echeance" | "statut">, aujourdhui: string): boolean {
  return action.statut !== "faite" && action.statut !== "abandonnee" && action.echeance < aujourdhui;
}

type Classable = Pick<RecommandationListee, "id" | "effet_attendu" | "effort" | "depend_direction" | "created_at">;

/** Lignes du plan : ordre des recommandations (classement de la méthode), puis échéance, puis ancienneté. */
export function ordonnerPlan<R extends Classable>(recommandations: R[], actions: ActionListee[]): { recommandation: R; action: ActionListee }[] {
  const { seul, direction } = classerRecommandations(recommandations);
  const parEcheance = (x: ActionListee, y: ActionListee) => x.echeance.localeCompare(y.echeance) || x.created_at.localeCompare(y.created_at);
  return [...seul, ...direction].flatMap((recommandation) =>
    actions
      .filter((a) => a.recommandation_id === recommandation.id)
      .sort(parEcheance)
      .map((action) => ({ recommandation, action })),
  );
}
