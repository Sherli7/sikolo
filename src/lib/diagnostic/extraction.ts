import { parse, type HTMLElement } from "node-html-parser";

export type Plateforme = "facebook" | "instagram" | "linkedin" | "x" | "youtube" | "tiktok" | "whatsapp";

export type Extraits = {
  titre: string | null;
  description: string | null;
  langue: string | null;
  versionsLinguistiques: number;
  viewport: boolean;
  images: { total: number; sansTexte: number; vides: number };
  contact: { email: boolean; telephone: boolean; page: boolean };
  reseaux: { plateforme: Plateforme; href: string; vide: boolean }[];
  liensInternes: URL[];
  texteVisible: number;
  /** Page d'attente de l'hébergeur ou du site : suspendu, en maintenance. */
  enAttente: boolean;
};

/** En dessous, la page n'a presque pas de texte : vide, d'attente, ou affichée par JavaScript. */
export const TEXTE_MINIMUM = 200;

const ATTENTE = /\bsuspend(u|ue|ed)\b|\b(en|under|scheduled|mode) maintenance\b|\bmaintenance (en cours|mode)\b/i;

const LIENS_INTERNES_MAX = 10;

/** Domaines de chaque plateforme, et mot qui la désigne sur une icône sans lien (classe, titre ou image). */
const PLATEFORMES: { plateforme: Plateforme; domaines: string[]; icone: RegExp }[] = [
  { plateforme: "facebook", domaines: ["facebook.com", "fb.com", "fb.me"], icone: /facebook\.com|\bfacebook\b/i },
  { plateforme: "instagram", domaines: ["instagram.com"], icone: /\binstagram\b/i },
  { plateforme: "linkedin", domaines: ["linkedin.com"], icone: /\blinkedin\b/i },
  { plateforme: "x", domaines: ["twitter.com", "x.com"], icone: /\bx\.com|\btwitter\b/i },
  { plateforme: "youtube", domaines: ["youtube.com", "youtu.be"], icone: /\byoutube\b/i },
  { plateforme: "tiktok", domaines: ["tiktok.com"], icone: /\btiktok\b/i },
  // « WhatsApp Image 2025… » est le nom des photos reçues par WhatsApp, pas une icône.
  { plateforme: "whatsapp", domaines: ["wa.me", "whatsapp.com"], icone: /\bwhatsapp\b(?![-_ ]*(image|video))/i },
];

const LANGUES = /^(english|français|francais|en|fr|anglais)$/i;

function texte(el: HTMLElement | null): string | null {
  const t = el?.text.replace(/\s+/g, " ").trim();
  return t ? t : null;
}

function memeSite(a: URL, b: URL): boolean {
  return a.hostname.replace(/^www\./, "") === b.hostname.replace(/^www\./, "");
}

function estVide(href: string | undefined): boolean {
  const h = (href ?? "").trim();
  return h === "" || h === "#" || /^javascript:/i.test(h);
}

function plateformeDuDomaine(hote: string): Plateforme | null {
  return PLATEFORMES.find(({ domaines }) => domaines.some((d) => hote === d || hote.endsWith(`.${d}`)))?.plateforme ?? null;
}

/** Réseau social visé par un lien : reconnu à son domaine, jamais à un mot de l'adresse ; pour une icône sans lien, à son apparence. */
function reseauDe(lien: HTMLElement, href: string, base: URL): { plateforme: Plateforme; href: string } | null {
  if (estVide(href)) {
    const indices = [lien.getAttribute("class"), lien.getAttribute("title"), lien.getAttribute("aria-label"), lien.text,
      ...lien.querySelectorAll("img, svg, i").flatMap((i) => [i.getAttribute("alt"), i.getAttribute("src"), i.getAttribute("class")])]
      .filter(Boolean)
      .join(" ");
    const plateforme = PLATEFORMES.find(({ icone }) => icone.test(indices))?.plateforme;
    return plateforme ? { plateforme, href } : null;
  }
  // « www.facebook.com/x » sans protocole : le navigateur y voit une page du site ; gardé tel quel, il sera déclaré cassé.
  const sansProtocole = /^[\w.-]+(?=\/|$)/.exec(href.trim())?.[0].toLowerCase();
  const malEcrit = sansProtocole ? plateformeDuDomaine(sansProtocole) : null;
  if (malEcrit) return { plateforme: malEcrit, href };
  let url: URL;
  try {
    url = new URL(href, base);
  } catch {
    return null;
  }
  const plateforme = /^https?:$/.test(url.protocol) ? plateformeDuDomaine(url.hostname) : null;
  return plateforme ? { plateforme, href: url.href } : null;
}

/** Relève dans le HTML de la page d'accueil ce que le diagnostic express sait constater. */
export function extraire(html: string, base: URL): Extraits {
  const doc = parse(html, { comment: false });
  const liens = doc.querySelectorAll("a");

  const hreflangs = new Set(doc.querySelectorAll("link[hreflang]").map((l) => l.getAttribute("hreflang")?.toLowerCase()));
  const lienDeLangue = liens.some((a) => LANGUES.test(a.text.trim()) && !estVide(a.getAttribute("href")));
  const images = doc.querySelectorAll("img");

  const reseaux: Extraits["reseaux"] = [];
  for (const a of liens) {
    const href = a.getAttribute("href") ?? "";
    const reseau = reseauDe(a, href, base);
    if (reseau && !reseaux.some((r) => r.plateforme === reseau.plateforme && r.href === reseau.href)) {
      reseaux.push({ ...reseau, vide: estVide(href) });
    }
  }

  // Liens internes : ceux du menu et de l'en-tête d'abord, sans ancre seule ni doublon.
  const enTete = new Set(doc.querySelectorAll("nav a, header a"));
  const ordonnes = [...liens.filter((a) => enTete.has(a)), ...liens.filter((a) => !enTete.has(a))];
  const vus = new Set<string>();
  const liensInternes: URL[] = [];
  for (const a of ordonnes) {
    const href = a.getAttribute("href");
    if (estVide(href) || href!.startsWith("#") || /^(mailto|tel):/i.test(href!)) continue;
    let url: URL;
    try {
      url = new URL(href!, base);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(url.protocol) || !memeSite(url, base)) continue;
    url.hash = "";
    if (vus.has(url.href)) continue;
    vus.add(url.href);
    liensInternes.push(url);
    if (liensInternes.length === LIENS_INTERNES_MAX) break;
  }

  const corps = doc.querySelector("body") ?? doc;
  corps.querySelectorAll("script, style, noscript, template").forEach((el) => el.remove());
  const titre = texte(doc.querySelector("title"));
  const visible = texte(corps) ?? "";

  return {
    titre,
    description: doc.querySelector('meta[name="description" i]')?.getAttribute("content")?.trim() || null,
    langue: doc.querySelector("html")?.getAttribute("lang")?.trim() || null,
    versionsLinguistiques: hreflangs.size > 0 ? hreflangs.size : lienDeLangue ? 2 : 0,
    viewport: doc.querySelectorAll('meta[name="viewport" i]').some((m) => /width\s*=/.test(m.getAttribute("content") ?? "")),
    images: {
      total: images.length,
      sansTexte: images.filter((i) => i.getAttribute("alt") === undefined).length,
      // Un alt="" se lit comme « image décorative » : il ne décrit rien.
      vides: images.filter((i) => i.getAttribute("alt")?.trim() === "").length,
    },
    contact: {
      email: liens.some((a) => /^mailto:/i.test(a.getAttribute("href") ?? "")),
      telephone: liens.some((a) => /^tel:/i.test(a.getAttribute("href") ?? "")),
      page: liens.some((a) => /contact/i.test(`${a.getAttribute("href") ?? ""} ${a.text}`) && !/^mailto:/i.test(a.getAttribute("href") ?? "")),
    },
    reseaux,
    liensInternes,
    texteVisible: visible.length,
    enAttente: visible.length < TEXTE_MINIMUM && ATTENTE.test(`${titre ?? ""} ${visible}`),
  };
}
