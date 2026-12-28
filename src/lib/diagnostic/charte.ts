import { parse } from "node-html-parser";

/** Charte relevée, prête pour l'aperçu : couleurs en `#rrggbb`, police et logo en adresse `data:` (rien n'est chargé ailleurs). */
export type Charte = {
  principale: string | null;
  secondaires: string[];
  police: { nom: string | null; dataUrl: string | null; generique: "serif" | "sans-serif" };
  logo: string | null;
};

const FEUILLES_MAX = 2;
const SECONDAIRES_MAX = 2;
const ECART_MIN = 60;
const PROPRIETES_COULEUR = /^(--[\w-]+|color|background(-color)?|border(-[\w-]+)?|fill|stroke|outline(-color)?)$/i;
const POLICES_SYSTEME = new Set(
  [
    "serif", "sans-serif", "monospace", "cursive", "fantasy", "system-ui", "ui-sans-serif", "ui-serif", "-apple-system",
    "blinkmacsystemfont", "segoe ui", "roboto", "helvetica", "helvetica neue", "arial", "times new roman", "times", "georgia",
    "verdana", "tahoma", "inherit", "initial", "unset", "emoji", "apple color emoji", "segoe ui emoji", "noto color emoji",
  ],
);
const ORDRE_FORMATS = ["woff2", "woff", "truetype", "opentype"];

type Rvb = [number, number, number];

const hex = ([r, v, b]: Rvb) => `#${[r, v, b].map((n) => Math.round(n).toString(16).padStart(2, "0")).join("")}`;

function hslVersRvb(h: number, s: number, l: number): Rvb {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r, v, b] = hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = l - c / 2;
  return [(r + m) * 255, (v + m) * 255, (b + m) * 255];
}

function rvbVersHsl([r, v, b]: Rvb): { s: number; l: number } {
  const [rr, vv, bb] = [r / 255, v / 255, b / 255];
  const max = Math.max(rr, vv, bb);
  const min = Math.min(rr, vv, bb);
  const l = (max + min) / 2;
  const s = max === min ? 0 : (max - min) / (1 - Math.abs(2 * l - 1));
  return { s, l };
}

const pourcent = (t: string) => (t.trim().endsWith("%") ? parseFloat(t) / 100 : parseFloat(t));

/** Couleur CSS lisible (`#rgb`, `#rrggbb`, `rgb()`, `hsl()`, avec transparence ≥ 0,5), en `#rrggbb` ; sinon null. */
function lireCouleur(jeton: string): string | null {
  const t = jeton.trim().toLowerCase();
  let m = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(t);
  if (m) {
    const h = m[1].length <= 4 ? [...m[1]].map((c) => c + c).join("") : m[1];
    if (h.length === 8 && parseInt(h.slice(6), 16) / 255 < 0.5) return null;
    return `#${h.slice(0, 6)}`;
  }
  m = /^rgba?\(([^)]*)\)$/.exec(t);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean);
    if (p.length < 3 || (p[3] !== undefined && pourcent(p[3]) < 0.5)) return null;
    const rvb = p.slice(0, 3).map((x) => (x.endsWith("%") ? pourcent(x) * 255 : parseFloat(x))) as Rvb;
    return rvb.every((n) => Number.isFinite(n) && n >= 0 && n <= 255) ? hex(rvb) : null;
  }
  m = /^hsla?\(([^)]*)\)$/.exec(t);
  if (m) {
    const p = m[1].split(/[\s,/]+/).filter(Boolean);
    if (p.length < 3 || (p[3] !== undefined && pourcent(p[3]) < 0.5)) return null;
    const [h, s, l] = [parseFloat(p[0]), pourcent(p[1]), pourcent(p[2])];
    return [h, s, l].every(Number.isFinite) && s >= 0 && s <= 1 && l >= 0 && l <= 1 ? hex(hslVersRvb(h, s, l)) : null;
  }
  return null;
}

const rvbDe = (c: string): Rvb => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
const ecart = (a: string, b: string) => Math.hypot(...rvbDe(a).map((n, i) => n - rvbDe(b)[i]));
/** Ni gris, ni presque noir, ni presque blanc. */
const estColoree = (c: string) => {
  const { s, l } = rvbVersHsl(rvbDe(c));
  return s >= 0.15 && l >= 0.08 && l <= 0.95;
};

/** Couleurs de la charte : `theme-color` d'abord, puis les plus fréquentes des propriétés de couleur. */
export function couleursDe(css: string[], couleurTheme: string | null): { principale: string | null; secondaires: string[] } {
  const frequences = new Map<string, number>();
  for (const texte of css) {
    for (const [, propriete, valeur] of texte.matchAll(/([\w-]+)\s*:\s*([^;{}]+)/g)) {
      if (!PROPRIETES_COULEUR.test(propriete)) continue;
      for (const [jeton] of valeur.matchAll(/#[0-9a-f]{3,8}\b|(?:rgb|hsl)a?\([^)]*\)/gi)) {
        const c = lireCouleur(jeton);
        if (c && estColoree(c)) frequences.set(c, (frequences.get(c) ?? 0) + 1);
      }
    }
  }
  // Tri stable : à fréquence égale, l'ordre d'apparition.
  const classees = [...frequences.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
  const theme = couleurTheme ? lireCouleur(couleurTheme) : null;
  const principale = theme && estColoree(theme) ? theme : (classees[0] ?? null);
  if (!principale) return { principale: null, secondaires: [] };
  const retenues = [principale];
  for (const c of classees) {
    if (retenues.length > SECONDAIRES_MAX) break;
    if (retenues.every((r) => ecart(r, c) >= ECART_MIN)) retenues.push(c);
  }
  return { principale, secondaires: retenues.slice(1) };
}

const familles = (valeur: string) =>
  valeur
    .split(",")
    .map((f) => f.trim().replace(/^["']|["']$/g, "").trim())
    .filter(Boolean);
const estPropre = (famille: string) => !POLICES_SYSTEME.has(famille.toLowerCase()) && !famille.startsWith("var(");
const generiqueDe = (valeur: string): "serif" | "sans-serif" => (/(^|[,\s])serif\b/i.test(valeur) && !/sans-serif/i.test(valeur) ? "serif" : "sans-serif");

/** Police propre au site : nom, fichier à télécharger (ou feuille Google Fonts à lire d'abord) et famille générique de repli. */
export function policeDe(css: string[], base: URL): { nom: string | null; fichier: URL | null; generique: "serif" | "sans-serif" } {
  const texte = css.join("\n");
  const sansFaces = texte.replace(/@font-face\s*\{[^}]*\}/gi, "");
  const declarations = [...sansFaces.matchAll(/([^{}]*)\{([^{}]*)\}/g)].flatMap(([, selecteur, corps]) =>
    [...corps.matchAll(/font-family\s*:\s*([^;}]+)/gi)].map(([, valeur]) => ({ selecteur: selecteur.trim(), valeur })),
  );

  const duCorps = declarations.find(
    (d) => d.selecteur.split(",").some((s) => /^(body|html)$/i.test(s.trim())) && familles(d.valeur).some(estPropre),
  );
  let choisie = duCorps;
  if (!choisie) {
    const compte = new Map<string, { n: number; valeur: string }>();
    for (const d of declarations) {
      const f = familles(d.valeur).find(estPropre);
      if (f) compte.set(f, { n: (compte.get(f)?.n ?? 0) + 1, valeur: compte.get(f)?.valeur ?? d.valeur });
    }
    const premiere = [...compte.entries()].sort((a, b) => b[1].n - a[1].n)[0];
    if (premiere) choisie = { selecteur: "", valeur: premiere[1].valeur };
  }
  const generique = choisie ? generiqueDe(choisie.valeur) : "sans-serif";
  const nom = choisie ? (familles(choisie.valeur).find(estPropre) ?? null) : null;
  if (!nom) return { nom: null, fichier: null, generique };

  const faces = [...texte.matchAll(/@font-face\s*\{([^}]*)\}/gi)]
    .map(([, corps]) => corps)
    .filter((corps) => familles(/font-family\s*:\s*([^;]+)/i.exec(corps)?.[1] ?? "")[0]?.toLowerCase() === nom.toLowerCase());
  const normale = (corps: string) => !/font-weight\s*:/i.test(corps) || /font-weight\s*:\s*(400|normal)\b/i.test(corps);
  const candidats = [...faces.filter(normale), ...faces.filter((f) => !normale(f))].flatMap((corps) =>
    [...(/src\s*:\s*([^;]+)/i.exec(corps)?.[1] ?? "").matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)\s*(?:format\(\s*["']?([\w-]+)["']?\s*\))?/gi)].map(
      ([, adresse, format]) => ({ adresse, format: (format ?? /\.(woff2|woff|ttf|otf)(\?|#|$)/i.exec(adresse)?.[1] ?? "").toLowerCase().replace("ttf", "truetype").replace("otf", "opentype") }),
    ),
  );
  const rang = (f: string) => (ORDRE_FORMATS.indexOf(f) === -1 ? ORDRE_FORMATS.length : ORDRE_FORMATS.indexOf(f));
  const meilleur = candidats.filter((c) => !c.adresse.startsWith("data:")).sort((a, b) => rang(a.format) - rang(b.format))[0];
  const google = /url\(\s*["']?(https:\/\/fonts\.googleapis\.com\/css[^"')]*)/i.exec(texte)?.[1] ?? /@import\s+["'](https:\/\/fonts\.googleapis\.com\/css[^"']*)/i.exec(texte)?.[1];
  let fichier: URL | null = null;
  try {
    fichier = meilleur ? new URL(meilleur.adresse, base) : google ? new URL(google) : null;
  } catch {
    fichier = null;
  }
  return { nom, fichier: fichier && /^https?:$/.test(fichier.protocol) ? fichier : null, generique };
}

function luminance(c: string): number {
  const [r, v, b] = rvbDe(c).map((n) => {
    const x = n / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * v + 0.0722 * b;
}

/** Noir ou blanc, celui qui se lit le mieux sur ce fond (contraste d'au moins 4,5:1) ; null si aucun. */
export function texteLisible(fond: string): "#000000" | "#ffffff" | null {
  if (!/^#[0-9a-f]{6}$/i.test(fond)) return null;
  const l = luminance(fond.toLowerCase());
  const surNoir = (l + 0.05) / 0.05;
  const surBlanc = 1.05 / (l + 0.05);
  const meilleur = Math.max(surNoir, surBlanc);
  if (meilleur < 4.5) return null;
  return surNoir >= surBlanc ? "#000000" : "#ffffff";
}

/** Ce que la page d'accueil donne pour la charte : feuilles de style à lire, logo, `theme-color` et CSS écrit dans la page. */
export function sourcesCharte(html: string, base: URL): { feuilles: URL[]; logo: URL | null; couleurTheme: string | null; css: string } {
  const doc = parse(html, { comment: false });
  const adresse = (href: string | undefined): URL | null => {
    if (!href?.trim()) return null;
    try {
      const u = new URL(href.trim(), base);
      return /^https?:$/.test(u.protocol) ? u : null;
    } catch {
      return null;
    }
  };
  const feuilles = doc
    .querySelectorAll("link")
    .filter((l) => (l.getAttribute("rel") ?? "").toLowerCase().split(/\s+/).includes("stylesheet"))
    .map((l) => adresse(l.getAttribute("href")))
    .filter((u): u is URL => u !== null)
    .slice(0, FEUILLES_MAX);

  const sansAccents = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const image =
    doc.querySelector("header img") ??
    doc.querySelectorAll("img").find((i) => /logo|embleme|armoiries|blason/.test(sansAccents(`${i.getAttribute("alt") ?? ""} ${i.getAttribute("src") ?? ""} ${i.getAttribute("class") ?? ""}`)));
  const icone = doc.querySelectorAll("link").find((l) => /apple-touch-icon/i.test(l.getAttribute("rel") ?? ""));
  const logo =
    adresse(image?.getAttribute("src")) ??
    adresse(icone?.getAttribute("href")) ??
    adresse(doc.querySelector('meta[property="og:image" i]')?.getAttribute("content"));

  const css = [
    ...doc.querySelectorAll("style").map((s) => s.text),
    ...doc.querySelectorAll("[style]").map((e) => `x{${e.getAttribute("style")}}`),
  ].join("\n");

  return {
    feuilles,
    logo,
    couleurTheme: doc.querySelector('meta[name="theme-color" i]')?.getAttribute("content")?.trim() || null,
    css,
  };
}
