/** Fuseau de l'agence (Cameroun) : toutes les dates de l'espace s'affichent à l'heure de Douala. */
export const FUSEAU_AGENCE = "Africa/Douala";

const dateHeure = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: FUSEAU_AGENCE });
const dateSeule = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeZone: FUSEAU_AGENCE });

export function formaterDateHeure(iso: string): string {
  return dateHeure.format(new Date(iso));
}

export function formaterDate(iso: string): string {
  return dateSeule.format(new Date(iso));
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Vrai pour un identifiant au format uuid (évite d'interroger la base avec une adresse fantaisiste). */
export function estUuid(valeur: string): boolean {
  return UUID.test(valeur);
}

const EMAIL_SIMPLE = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/;

/** Lien mailto seulement pour une adresse simple : une adresse avec « ? » ou « & » pourrait ajouter des destinataires. */
export function lienMailto(email: string): string | null {
  return EMAIL_SIMPLE.test(email) && !email.includes("%") ? `mailto:${email}` : null;
}
