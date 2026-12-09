export type ErreurAdresse = "vide" | "invalide" | "protocole" | "port" | "identifiants";

/**
 * Transforme la saisie du visiteur en adresse lisible par le diagnostic : https par défaut, nom de domaine
 * avec un point, ports 80 et 443 seulement. Les hôtes de test (« hote:port ») échappent aux règles de port et de nom.
 */
export function normaliserAdresse(
  saisie: string,
  hotesAutorises: string[] = [],
): { ok: true; url: URL } | { ok: false; erreur: ErreurAdresse } {
  const texte = saisie.trim();
  if (texte === "") return { ok: false, erreur: "vide" };
  if (/\s/.test(texte)) return { ok: false, erreur: "invalide" };

  const avecProtocole = /^[a-z][a-z0-9+.-]*:\/\//i.test(texte) ? texte : `https://${texte}`;
  let url: URL;
  try {
    url = new URL(avecProtocole);
  } catch {
    return { ok: false, erreur: "invalide" };
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") return { ok: false, erreur: "protocole" };
  if (url.username || url.password) return { ok: false, erreur: "identifiants" };
  if (hotesAutorises.includes(url.host)) return { ok: true, url };
  if (url.port !== "") return { ok: false, erreur: "port" };
  if (!url.hostname.includes(".") || url.hostname.endsWith(".")) return { ok: false, erreur: "invalide" };
  return { ok: true, url };
}
