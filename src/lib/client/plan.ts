import { z } from "zod";
import { STATUTS_ACTION } from "@/lib/audit/plan-action";

/** Forme du plan d'action renvoyé par la fonction client_plan (vérifiée avant affichage). */
export const schemaPlanClient = z.array(
  z.object({
    id: z.string(),
    intitule: z.string(),
    groupe: z.enum(["seul", "direction"]),
    actions: z.array(
      z.object({
        id: z.string(),
        intitule: z.string(),
        responsable: z.string(),
        echeance: z.string(),
        indicateur: z.string(),
        statut: z.enum(STATUTS_ACTION),
        en_retard: z.boolean(),
      }),
    ),
  }),
);

export type RecommandationClient = z.infer<typeof schemaPlanClient>[number];
export type ActionClient = RecommandationClient["actions"][number];
