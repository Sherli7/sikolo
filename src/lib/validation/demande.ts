import { z } from "zod";
import { SLUGS_POLES } from "@/lib/types-publics";

export const CHAMPS_DEMANDE = [
  "institution",
  "nom",
  "fonction",
  "email",
  "telephone",
  "besoin",
  "pole",
  "consentement",
] as const;
export type ChampDemande = (typeof CHAMPS_DEMANDE)[number];

const texte = (min: number, max: number) => z.string().trim().min(min).max(max);

export const schemaDemande = z.object({
  institution: texte(2, 200),
  nom: texte(2, 200),
  fonction: texte(2, 200),
  email: z.string().trim().max(254).pipe(z.email()),
  telephone: texte(6, 40).regex(/^[\d\s+().-]+$/),
  besoin: texte(10, 5000),
  pole: z
    .union([z.literal(""), z.enum(SLUGS_POLES)])
    .optional()
    .transform((v) => (v ? v : null)),
  consentement: z.literal("on").transform(() => true as const),
});

export type Demande = z.output<typeof schemaDemande>;

export type ResultatValidation =
  | { succes: true; donnees: Demande }
  | { succes: false; erreurs: Partial<Record<ChampDemande, string>> };

/**
 * Valide les champs du formulaire. En cas d'erreur, chaque champ fautif reçoit la clé
 * de son message dans `contact.erreurs` (ici, le nom du champ lui-même).
 */
export function validerDemande(entree: Record<string, unknown>): ResultatValidation {
  const r = schemaDemande.safeParse(entree);
  if (r.success) return { succes: true, donnees: r.data };
  const erreurs: Partial<Record<ChampDemande, string>> = {};
  for (const probleme of r.error.issues) {
    const champ = probleme.path[0] as ChampDemande;
    if (CHAMPS_DEMANDE.includes(champ)) erreurs[champ] = champ;
  }
  return { succes: false, erreurs };
}
