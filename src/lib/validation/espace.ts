import { z } from "zod";

/**
 * Formulaires de l'espace agence. Chaque champ en erreur reçoit comme clé de message
 * son propre nom (traduit dans `espace.erreurs.<formulaire>.<champ>`).
 */
export type ResultatFormulaire<T> =
  | { succes: true; donnees: T }
  | { succes: false; erreurs: Record<string, string> };

export function validerFormulaire<S extends z.ZodType>(schema: S, entree: unknown): ResultatFormulaire<z.output<S>> {
  const r = schema.safeParse(entree);
  if (r.success) return { succes: true, donnees: r.data };
  const erreurs: Record<string, string> = {};
  for (const probleme of r.error.issues) {
    const champ = String(probleme.path[0] ?? "");
    if (champ && !erreurs[champ]) erreurs[champ] = champ;
  }
  return { succes: false, erreurs };
}

/** Convertit un FormData en objet simple (première valeur de chaque champ). */
export function versObjet(formData: FormData): Record<string, string> {
  const objet: Record<string, string> = {};
  for (const [cle, valeur] of formData.entries()) {
    if (typeof valeur === "string" && !(cle in objet)) objet[cle] = valeur;
  }
  return objet;
}

const email = z.string().trim().max(254).pipe(z.email());

export const LONGUEUR_MIN_MOT_DE_PASSE = 10;

export const schemaConnexion = z.object({
  email,
  motDePasse: z.string().min(1).max(200),
});

export const schemaEmail = z.object({ email });

export const schemaNouveauMotDePasse = z
  .object({
    motDePasse: z.string().min(LONGUEUR_MIN_MOT_DE_PASSE).max(200),
    confirmation: z.string(),
  })
  .refine((v) => v.motDePasse === v.confirmation, { path: ["confirmation"] });

const nom = z.string().trim().min(2).max(200);

export const schemaInvitation = z.object({
  nom,
  email,
  role: z.enum(["admin", "consultant"]),
});

export const schemaNom = z.object({ nom });

export const CIBLES_NOTE = ["demande", "institution", "mission"] as const;
export type CibleNote = (typeof CIBLES_NOTE)[number];

export const schemaNote = z.object({
  contenu: z.string().trim().min(1).max(5000),
});

const texteOptionnel = (max: number) => z.string().trim().max(max).default("");

export const schemaInstitution = z.object({
  nom,
  sigle: texteOptionnel(30),
  type: z.enum(["universite", "institut", "grande_ecole", "centre_recherche", "autre"]),
  ville: texteOptionnel(100),
  pays: z.string().trim().min(2).max(100),
  site_web: z
    .string()
    .trim()
    .max(300)
    .default("")
    .refine((v) => v === "" || /^https:\/\/[^\s]+\.[^\s]+$/.test(v)),
});

export const schemaContact = z.object({
  nom,
  fonction: texteOptionnel(200),
  email: z.union([z.literal(""), email]).default(""),
  telephone: texteOptionnel(40),
  est_decideur: z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean()),
});
