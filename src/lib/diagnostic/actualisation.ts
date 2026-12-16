import { parse } from "node-html-parser";
import type { Constat } from "./constats";

const JOUR_MS = 86_400_000;
const FRAICHEUR_JOURS = 90;
/** En dessous de ce nombre de publications sur la période, le rythme est « à noter », pas un appui. */
const PUBLICATIONS_MIN = 3;
const DOUALA_MS = 3_600_000; // UTC+1, sans heure d'été

/** Où lire la fréquence de mise à jour : le flux déclaré par l'accueil (sinon /feed/, celui de WordPress), puis le plan du site. */
export function sourcesActualisation(html: string, base: URL): URL[] {
  const declare = parse(html)
    .querySelectorAll('link[rel="alternate"]')
    .find((l) => /application\/(rss|atom)\+xml/i.test(l.getAttribute("type") ?? ""))
    ?.getAttribute("href");
  let flux: URL;
  try {
    flux = declare ? new URL(declare, base) : new URL("/feed/", base);
    if (!/^https?:$/.test(flux.protocol)) flux = new URL("/feed/", base);
  } catch {
    flux = new URL("/feed/", base);
  }
  return [flux, new URL("/sitemap.xml", base)];
}

function lireDate(texte: string, limite: number): Date | null {
  const t = Date.parse(texte.trim());
  return Number.isNaN(t) || t > limite ? null : new Date(t);
}

/** Dates de publication des entrées d'un flux RSS ou Atom (jamais la date du flux lui-même). */
function publications(flux: string, limite: number): Date[] {
  const dates: Date[] = [];
  for (const [entree] of flux.matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/gi)) {
    const m = /<(pubDate|published|dc:date|updated)\b[^>]*>([^<]*)</i.exec(entree);
    const d = m ? lireDate(m[2], limite) : null;
    if (d) dates.push(d);
  }
  return dates;
}

/** Dates `lastmod` d'un plan du site ; aucune si elles sont toutes identiques (date de génération, pas de modification). */
function modifications(plan: string, limite: number): Date[] {
  const brutes = [...plan.matchAll(/<lastmod>([^<]*)<\/lastmod>/gi)].map((m) => m[1].trim());
  if (brutes.length > 1 && new Set(brutes).size === 1) return [];
  return brutes.map((b) => lireDate(b, limite)).filter((d): d is Date => d !== null);
}

const plusRecente = (dates: Date[]) => dates.reduce<Date | null>((a, d) => (!a || d > a ? d : a), null);
function jjmmaaaa(d: Date): string {
  const l = new Date(d.getTime() + DOUALA_MS);
  return `${String(l.getUTCDate()).padStart(2, "0")}/${String(l.getUTCMonth() + 1).padStart(2, "0")}/${l.getUTCFullYear()}`;
}

/** Fréquence de mise à jour : le flux d'actualités prime sur le plan du site ; sans date lisible, « non vérifié ». */
export function constatActualisation({ flux, plan, maintenant }: { flux: string | null; plan: string | null; maintenant: Date }): Constat {
  const limite = maintenant.getTime() + JOUR_MS;
  const seuil = maintenant.getTime() - FRAICHEUR_JOURS * JOUR_MS;
  const constat = (cle: string, appreciation: Constat["appreciation"], valeurs?: Constat["valeurs"]): Constat => ({
    aspect: "actualisation",
    cle: `actualisation.${cle}`,
    appreciation,
    critere: "qualite_contenu",
    ...(valeurs ? { valeurs } : {}),
  });

  const publiees = flux ? publications(flux, limite) : [];
  const derniere = plusRecente(publiees);
  if (derniere) {
    if (derniere.getTime() < seuil) return constat("publications_anciennes", "limite", { date: jjmmaaaa(derniere) });
    const n = publiees.filter((d) => d.getTime() >= seuil).length;
    return n >= PUBLICATIONS_MIN
      ? constat("publications_recentes", "appui", { date: jjmmaaaa(derniere), n })
      : constat("publications_rares", "a_noter", { date: jjmmaaaa(derniere), n });
  }
  const modifiee = plusRecente(plan ? modifications(plan, limite) : []);
  if (modifiee) {
    return modifiee.getTime() >= seuil
      ? constat("modification_recente", "appui", { date: jjmmaaaa(modifiee) })
      : constat("modification_ancienne", "limite", { date: jjmmaaaa(modifiee) });
  }
  return constat("non_relevee", "non_verifie");
}
