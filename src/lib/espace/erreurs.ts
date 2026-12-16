/** Codes stables levés par les déclencheurs SQL (raise exception '<code>'), traduits par l'interface. */
export const CODES_REFUS = [
  "soi_meme",
  "dernier_admin",
  "reserve_admin",
  "champ_protege",
  "transition_interdite",
  "deja_convertie",
  "mission_close",
  "motif_obligatoire",
  "formule_protegee",
  "critere_niveau",
  "trop_de_captures",
  "date_future",
  "mission_differente",
  "observation_introuvable",
  "version_concurrente",
  "rapport_incomplet",
  "rapport_fige",
  "deja_disponible",
  "ia_non_autorisee",
  "capture_manquante",
  "image_illisible",
  "stockage_indisponible",
  // En dernier : « observation_introuvable » doit être reconnu avant lui.
  "introuvable",
] as const;

export type CodeRefus = (typeof CODES_REFUS)[number];

/** Retrouve le code d'un refus de la base dans un message d'erreur Supabase ; sinon « serveur ». */
export function codeDeRefus(message: string | undefined | null): CodeRefus | "serveur" {
  if (!message) return "serveur";
  return CODES_REFUS.find((c) => message.includes(c)) ?? "serveur";
}
