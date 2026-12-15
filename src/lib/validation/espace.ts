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

/** Invitation : l'institution n'est demandée (et gardée) que pour un compte client. */
export const schemaInvitation = z
  .object({
    nom,
    email,
    role: z.enum(["admin", "consultant", "client"]),
    institution_id: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    if (v.role === "client" && !z.uuid().safeParse(v.institution_id ?? "").success) {
      ctx.addIssue({ code: "custom", path: ["institution_id"], message: "institution_id" });
    }
  })
  .transform(({ institution_id, ...v }) => (v.role === "client" ? { ...v, institution_id } : v));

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

const uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i);
const uuidOuVide = z.union([z.literal(""), uuid]).default("");
const formule = z.enum(["", "diagnostic", "structuration", "accompagnement", "ia-responsable", "transformation"]).default("");

export const schemaMission = z.object({
  institution_id: uuid,
  titre: nom,
  formule,
  consultant_id: uuidOuVide,
});

export const schemaConversion = z
  .object({
    institution_mode: z.enum(["existante", "nouvelle"]),
    institution_id: uuidOuVide,
    nouvelle_nom: z.string().trim().max(200).default(""),
    nouvelle_type: z.enum(["universite", "institut", "grande_ecole", "centre_recherche", "autre"]).default("autre"),
    nouvelle_ville: texteOptionnel(100),
    ajouter_contact: z.preprocess((v) => v === "on", z.boolean()),
    titre: nom,
    formule,
    consultant_id: uuidOuVide,
  })
  .superRefine((v, ctx) => {
    if (v.institution_mode === "existante" && !v.institution_id) ctx.addIssue({ code: "custom", path: ["institution_id"], message: "institution_id" });
    if (v.institution_mode === "nouvelle" && v.nouvelle_nom.length < 2) ctx.addIssue({ code: "custom", path: ["nouvelle_nom"], message: "nouvelle_nom" });
  });

export const schemaCloture = z
  .object({
    etat: z.enum(["terminee", "abandonnee"]),
    motif: z.string().trim().max(2000).default(""),
  })
  .refine((v) => v.etat !== "abandonnee" || v.motif.length > 0, { path: ["motif"] });

const date = z.union([z.literal(""), z.iso.date()]).default("");

export const schemaDates = z
  .object({ date_debut: date, date_fin: date })
  .refine((v) => !v.date_debut || !v.date_fin || v.date_fin >= v.date_debut, { path: ["date_fin"] });

export const schemaCoordonnees = z.object({
  email_contact: z.union([z.literal(""), email]).default(""),
  telephone: texteOptionnel(40),
  adresse: texteOptionnel(500),
});

const adresseHttps = z
  .string()
  .trim()
  .max(300)
  .default("")
  .refine((v) => v === "" || /^https:\/\/[^\s]+\.[^\s]+$/.test(v));

export const schemaReseau = z.object({
  plateforme: z.string().trim().min(1).max(60),
  url: adresseHttps,
  ordre: z.coerce.number().int().min(0).max(999).default(0),
  actif: z.preprocess((v) => v === "on" || v === true, z.boolean()),
});

const montant = z.preprocess(
  (v) => (typeof v === "string" ? v.replace(/[\s  ]/g, "") : v),
  z.union([z.literal(""), z.coerce.number().int().min(0).max(1_000_000_000)]),
);

export const schemaTarif = z
  .object({
    montant_min: montant.default(""),
    montant_max: montant.default(""),
    unite: z.enum(["forfait", "jour", "session", "mois"]),
    note: texteOptionnel(200),
    prestation: z.string().trim().max(200).optional(),
    ordre: z.coerce.number().int().min(0).max(999).optional(),
  })
  .refine((v) => v.montant_min === "" || v.montant_max === "" || v.montant_min <= v.montant_max, { path: ["montant_max"] });

export const schemaPrestation = z.object({
  prestation: z.string().trim().min(1).max(200),
  montant_min: montant.default(""),
  montant_max: montant.default(""),
  unite: z.enum(["forfait", "jour", "session", "mois"]),
});
