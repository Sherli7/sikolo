/** État renvoyé par les Server Actions des formulaires de l'espace. */
export type EtatAction = {
  statut: "repos" | "erreur" | "succes";
  /** Champ → clé de message dans espace.erreurs.<formulaire>. */
  erreurs?: Record<string, string>;
  /** Clé d'un message global (erreur serveur, refus…), propre à chaque formulaire. */
  message?: string;
  /** Valeurs à insérer dans ce message (figures en cause, par exemple). */
  parametres?: Record<string, string | number>;
  /** Saisie renvoyée pour la réafficher après une erreur (jamais de mot de passe). */
  valeurs?: Record<string, string>;
};

export const ETAT_REPOS: EtatAction = { statut: "repos" };

/** Ce que montre le résumé d'erreurs : la liste des champs, un message global, ou rien (jamais un cadre vide). */
export function contenuDuResume(etat: EtatAction, champs: string[], messageGlobal: string | undefined): "champs" | "message" | "rien" {
  if (etat.statut !== "erreur") return "rien";
  if (champs.length > 0) return "champs";
  return messageGlobal ? "message" : "rien";
}
