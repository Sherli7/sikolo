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
};

const LIENS_INTERNES_MAX = 10;

/** Indices d'une plateforme, dans l'adresse ou, pour une icône sans lien, dans sa classe, son titre ou son image. */
const PLATEFORMES: [Plateforme, RegExp][] = [
  ["facebook", /facebook\.com|fb\.com|\bfacebook\b/i],
  ["instagram", /instagram\.com|\binstagram\b/i],
  ["linkedin", /linkedin\.com|\blinkedin\b/i],
  ["x", /twitter\.com|\bx\.com|\btwitter\b/i],
  ["youtube", /youtube\.com|youtu\.be|\byoutube\b/i],
  ["tiktok", /tiktok\.com|\btiktok\b/i],
  ["whatsapp", /wa\.me|whatsapp\.com|\bwhatsapp\b/i],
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

function plateformeDe(lien: HTMLElement, href: string): Plateforme | null {
  const indices = estVide(href)
    ? [lien.getAttribute("class"), lien.getAttribute("title"), lien.getAttribute("aria-label"), lien.text,
       ...lien.querySelectorAll("img, svg, i").flatMap((i) => [i.getAttribute("alt"), i.getAttribute("src"), i.getAttribute("class")])]
        .filter(Boolean)
        .join(" ")
    : href;
  return PLATEFORMES.find(([, motif]) => motif.test(indices))?.[0] ?? null;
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
    const plateforme = plateformeDe(a, href);
    if (plateforme && !reseaux.some((r) => r.plateforme === plateforme && r.href === href)) {
      reseaux.push({ plateforme, href, vide: estVide(href) });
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

  return {
    titre: texte(doc.querySelector("title")),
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
    texteVisible: corps.text.replace(/\s+/g, " ").trim().length,
  };
}
