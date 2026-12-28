/**
 * Enveloppe l'action du formulaire : le serveur ne reçoit que le formulaire, jamais le résultat précédent
 * (police et logo pèsent plusieurs centaines de Ko). Le numéro d'envoi sert de clé pour remonter le formulaire.
 */
export function envoyerSansEtat<R extends object>(action: (formData: FormData) => Promise<R>) {
  return async (precedent: { envoi?: number }, formData: FormData): Promise<R & { envoi: number }> => ({
    ...(await action(formData)),
    envoi: (precedent.envoi ?? 0) + 1,
  });
}
