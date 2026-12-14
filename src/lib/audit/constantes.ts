import { FUSEAU_AGENCE } from "@/lib/espace/format";

/** Les trois niveaux de l'audit : 1 conditions de production, 2 communication émise, 3 communication reçue. */
export const NIVEAUX = [1, 2, 3] as const;
export type Niveau = (typeof NIVEAUX)[number];

/** Nature d'une observation : la méthode ne confond jamais fait observé, déclaration, prescription et perception. */
export const NATURES = ["fait_observe", "declaration", "prescription", "perception"] as const;
export type Nature = (typeof NATURES)[number];

/** Supports proposés à la saisie (la saisie libre reste permise). */
export const SUPPORTS_SUGGERES = [
  "Site web",
  "Facebook",
  "WhatsApp",
  "LinkedIn",
  "YouTube",
  "X",
  "Instagram",
  "TikTok",
  "Document",
  "Entretien",
  "Questionnaire",
] as const;

/** Captures : 4 Mo au plus (sous le plafond de 4,5 Mo d'une requête Vercel), 10 par observation. */
export const TAILLE_MAX_CAPTURE = 4_194_304;
export const CAPTURES_MAX = 10;
/** Réduction dans le navigateur avant l'envoi. */
export const LARGEUR_MAX = 1600;
export const SEUIL_REENCODAGE = 1_048_576;
export const QUALITE_JPEG = 0.85;
/** Durée de validité des URL signées des miniatures, en secondes. */
export const DUREE_URL_SIGNEE = 600;

const jourDouala = new Intl.DateTimeFormat("en-CA", { timeZone: FUSEAU_AGENCE, year: "numeric", month: "2-digit", day: "2-digit" });

/** Date du jour à Douala, au format AAAA-MM-JJ. */
export function aujourdhuiADouala(maintenant: Date): string {
  return jourDouala.format(maintenant);
}
