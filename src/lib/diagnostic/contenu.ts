import { parse, type HTMLElement } from "node-html-parser";

/** Textes du site repris tels quels dans l'aperçu : rien n'y est inventé. */
export type ContenuSite = {
  nom: string | null;
  description: string | null;
  menu: string[];
  actualites: { titre: string; date: string | null }[];
  email: string | null;
  telephone: string | null;
};

const LONGUEUR = 60;
const LONGUEUR_DESCRIPTION = 300;
const MENU_MAX = 7;
const ACTUALITES_MAX = 3;
const ACTUALITES = /actualites?|\bactus?\b|\bnews\b|agenda|evenements?|\bcommuniques?\b|\bblog\b|nouveautes/;
const MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];
const DATE_CHIFFRES = /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/;
const DATE_LETTRES = /\b(\d{1,2})(?:er)?\s+(janvier|f[ée]vrier|mars|avril|mai|juin|juillet|ao[uû]t|septembre|octobre|novembre|d[ée]cembre)\s+(\d{4})\b/i;

const sansAccents = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const propre = (t: string) => t.replace(/\s+/g, " ").trim();
const deux = (n: number | string) => String(n).padStart(2, "0");

function couper(t: string, max: number): string {
  const chars = [...t];
  return chars.length > max ? `${chars.slice(0, max - 1).join("").trimEnd()}…` : t;
}

function dateDe(el: HTMLElement): string | null {
  const horodatage = /^(\d{4})-(\d{2})-(\d{2})/.exec(el.querySelector("time[datetime]")?.getAttribute("datetime") ?? "");
  if (horodatage) return `${horodatage[3]}/${horodatage[2]}/${horodatage[1]}`;
  const texte = propre(el.text);
  const chiffres = DATE_CHIFFRES.exec(texte);
  if (chiffres) return `${deux(chiffres[1])}/${deux(chiffres[2])}/${chiffres[3]}`;
  const lettres = DATE_LETTRES.exec(texte);
  if (lettres) return `${deux(lettres[1])}/${deux(MOIS.indexOf(sansAccents(lettres[2])) + 1)}/${lettres[3]}`;
  return null;
}

function titreDe(el: HTMLElement): string {
  const brut = el.querySelector("h2, h3, h4")?.text ?? el.querySelector("a")?.text ?? el.text;
  return propre(propre(brut).replace(DATE_CHIFFRES, "").replace(DATE_LETTRES, "").replace(/^(publi[ée] le|le)\s+/i, "").replace(/^[\s,–-]+/, ""));
}

/** Jusqu'à 3 actualités : les articles ou éléments de liste de la section titrée « Actualités », sinon ses titres et liens. */
function actualitesDe(doc: HTMLElement): ContenuSite["actualites"] {
  const titre = doc.querySelectorAll("h1, h2, h3, h4").find((h) => ACTUALITES.test(sansAccents(h.text)));
  const section = titre?.parentNode;
  if (!titre || !section) return [];
  const blocs = section.querySelectorAll("article, li");
  const elements = blocs.length > 0 ? blocs : section.querySelectorAll("h2, h3, h4, a").filter((e) => e !== titre);
  const vus = new Set<string>();
  const actualites: ContenuSite["actualites"] = [];
  for (const el of elements) {
    const t = titreDe(el);
    if (!t || vus.has(t)) continue;
    vus.add(t);
    actualites.push({ titre: couper(t, LONGUEUR), date: dateDe(el) });
    if (actualites.length === ACTUALITES_MAX) break;
  }
  return actualites;
}

function coordonnee(doc: HTMLElement, prefixe: "mailto:" | "tel:"): string | null {
  const href = doc.querySelectorAll("a").map((a) => a.getAttribute("href") ?? "").find((h) => h.toLowerCase().startsWith(prefixe));
  if (!href) return null;
  const valeur = href.slice(prefixe.length).split("?")[0].trim();
  try {
    return decodeURIComponent(valeur) || null;
  } catch {
    return valeur || null;
  }
}

/** Relève les textes du site repris dans l'aperçu. `nomReleve` : nom retenu par le constat du nom, s'il y en a un. */
export function contenuDuSite(html: string, nomReleve: string | null): ContenuSite {
  const doc = parse(html, { comment: false });
  doc.querySelectorAll("script, style, noscript, template").forEach((el) => el.remove());

  const meta = (selecteur: string) => propre(doc.querySelector(selecteur)?.getAttribute("content") ?? "");
  const description = meta('meta[name="description" i]') || meta('meta[property="og:description" i]');
  const titre = propre(doc.querySelector("title")?.text ?? "");

  const menu: string[] = [];
  for (const a of doc.querySelectorAll("nav a, header a")) {
    const t = couper(propre(a.text), LONGUEUR);
    if (t && !menu.includes(t)) menu.push(t);
    if (menu.length === MENU_MAX) break;
  }

  return {
    nom: nomReleve ?? (titre ? couper(titre, LONGUEUR) : null),
    description: description ? couper(description, LONGUEUR_DESCRIPTION) : null,
    menu,
    actualites: actualitesDe(doc),
    email: coordonnee(doc, "mailto:"),
    telephone: coordonnee(doc, "tel:"),
  };
}
