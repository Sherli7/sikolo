import type { Lecture } from "./lecture";

/** ok : le lien répond ; casse : introuvable (404, 410, domaine inconnu) ; refuse : la plateforme bloque les robots ; delai : pas de réponse exploitable. */
export type EtatLien = "ok" | "casse" | "refuse" | "delai";
export type LienVerifie = { url: string; etat: EtatLien };
export type Lire = (url: URL, methode: "GET" | "HEAD") => Promise<Lecture>;

const PAGE_DE_CONNEXION = /\/login|\/accounts\/login|authwall/i;

/** Classe une lecture sans jamais déclarer « cassé » un lien qu'une plateforme refuse de montrer à un robot. */
export function etatDeLecture(l: Lecture): EtatLien {
  if (!l.ok) {
    if (l.raison === "dns") return "casse";
    if (l.raison === "delai" || l.raison === "dns_delai" || l.raison === "connexion") return "delai";
    if (l.raison === "trop_lourd") return "ok";
    return "refuse";
  }
  if (l.statut === 404 || l.statut === 410) return "casse";
  if (l.statut === 999) return "refuse"; // LinkedIn répond 999 aux robots.
  if (l.statut >= 500) return "delai";
  if (l.statut >= 400) return "refuse";
  if (PAGE_DE_CONNEXION.test(l.urlFinale.pathname + l.urlFinale.search)) return "refuse";
  return "ok";
}

async function verifierUn(url: string, lire: Lire): Promise<LienVerifie> {
  let adresse: URL;
  try {
    adresse = new URL(url);
  } catch {
    return { url, etat: "casse" };
  }
  let lecture = await lire(adresse, "HEAD");
  if (lecture.ok && lecture.statut === 405) lecture = await lire(adresse, "GET");
  return { url, etat: etatDeLecture(lecture) };
}

/** Vérifie au plus `max` liens distincts, `parDomaine` à la fois par domaine ; le résultat suit l'ordre reçu. */
export async function verifierLiens(
  urls: string[],
  lire: Lire,
  { max = 20, parDomaine = 3 }: { max?: number; parDomaine?: number } = {},
): Promise<LienVerifie[]> {
  const retenus = [...new Set(urls)].slice(0, max);
  const resultats: LienVerifie[] = new Array(retenus.length);
  const parHote = new Map<string, number[]>();
  retenus.forEach((url, i) => {
    let hote: string;
    try {
      hote = new URL(url).hostname;
    } catch {
      hote = "";
    }
    parHote.set(hote, [...(parHote.get(hote) ?? []), i]);
  });

  await Promise.all(
    [...parHote.values()].map(async (indices) => {
      const file = [...indices];
      const ouvriers = Array.from({ length: Math.min(parDomaine, file.length) }, async () => {
        for (let i = file.shift(); i !== undefined; i = file.shift()) {
          resultats[i] = await verifierUn(retenus[i], lire);
        }
      });
      await Promise.all(ouvriers);
    }),
  );
  return resultats;
}
