import { parse } from "node-html-parser";
import type { Constat } from "./constats";

export type Zone = "ou_suis_je" | "offre" | "nouveautes" | "chemins" | "ouverture";
export type Marquage = "present" | "a_ameliorer" | "non_releve";
export type ElementCible = { zone: Zone; cle: string; marquage: Marquage; valeurs?: Record<string, string | number> };

const JOUR_MS = 86_400_000;
const FRAICHEUR_JOURS = 90;
const AVANCE_MAX_JOURS = 30;
const MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];

/** Mots-clés cherchés dans les liens et les titres de la page (texte sans accents, en minuscules). */
const MOTS: Record<string, RegExp> = {
  presentation: /presentation|a propos|about|mot du (recteur|directeur|president)|historique|qui sommes[- ]nous/,
  // Élargis aux structures qui ne sont pas des universités (programmes de formation, centres) : pôles, filiales, antennes.
  composantes: /\bfacultes?\b|\becoles?\b|\binstituts?\b|departements?|etablissements|composantes|\bpoles?\b|antennes?|faculties|schools/,
  formations: /\bformations?\b|filieres?|\bprogrammes?\b|\bcycles?\b|\blicences?\b|\bmasters?\b|diplomes?|\bprograms?\b|\bcourses\b/,
  actualites: /actualites?|\bactus?\b|\bnews\b|agenda|evenements?|\bcommuniques?\b/,
  plan_du_site: /plan[- ]du[- ]site|sitemap/,
  acces: /plan d.acces|localisation|nous trouver|acces au campus|itineraire|how to find/,
  international: /international|cooperation|partenariats?|partenaires (etrangers|internationaux)|mobilite|\benglish\b/,
  debouches: /orientation|debouches?|insertion|carrieres?|\bemplois?\b(?!\s+du\s+temps)|\bstages?\b|alumni|careers?/,
  vie_etudiante: /vie[- ]etudiante|vie[- ](de|sur le)[- ]campus|associations? (etudiantes?|des etudiants)|logement|restauration|\bauditeurs?\b|\bapprenants?\b|\bparticipants?\b|\bstagiaires?\b|student life/,
  inscription: /inscriptions?|candidatures?|admissions?|concours|\bapply\b/,
  // Pas « médiathèque » : sur les sites relevés, c'est une galerie de photos et de vidéos.
  bibliotheque: /bibliotheque|catalogue|library/,
};

/** Faux amis : « Inscription à la newsletter » n'est pas une inscription en ligne, un catalogue de formations n'est pas une bibliothèque. */
const EXCLUS: Record<string, RegExp> = {
  inscription: /newsletter|lettre d.information|infolettre/,
  bibliotheque: /catalogue des (formations|programmes|cours)/,
};

const sansAccents = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const deuxChiffres = (n: number) => String(n).padStart(2, "0");

function dateValide(annee: number, mois: number, jour: number): Date | null {
  if (annee < 2000 || mois < 1 || mois > 12 || jour < 1 || jour > 31) return null;
  const d = new Date(Date.UTC(annee, mois - 1, jour));
  return d.getUTCMonth() === mois - 1 ? d : null;
}

/** Jour calendaire à Douala (UTC+1, sans heure d'été), en minuit UTC pour comparer aux dates lues. */
function jourADouala(maintenant: Date): number {
  const decale = new Date(maintenant.getTime() + 3_600_000);
  return Date.UTC(decale.getUTCFullYear(), decale.getUTCMonth(), decale.getUTCDate());
}

/** Date la plus récente visible sur la page, en ignorant les dates trop lointaines dans le futur (événements annoncés). */
function dateLaPlusRecente(texte: string, horodatages: string[], maintenant: Date): Date | null {
  const dates: (Date | null)[] = [];
  for (const m of texte.matchAll(/\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})\b/g)) dates.push(dateValide(+m[3], +m[2], +m[1]));
  for (const m of texte.matchAll(new RegExp(`\\b(\\d{1,2})(?:er)?\\s+(${MOIS.join("|")})\\s+(\\d{4})\\b`, "g"))) {
    dates.push(dateValide(+m[3], MOIS.indexOf(m[2]) + 1, +m[1]));
  }
  for (const h of horodatages) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(h);
    if (m) dates.push(dateValide(+m[1], +m[2], +m[3]));
  }
  const limite = maintenant.getTime() + AVANCE_MAX_JOURS * JOUR_MS;
  // Une date du jour hors <time> est le plus souvent celle qu'affiche le gabarit (« Lundi 14 décembre »), pas une actualité.
  const aujourdhui = jourADouala(maintenant);
  const horsGabarit = dates.slice(0, dates.length - horodatages.length).map((d) => (d && d.getTime() === aujourdhui ? null : d));
  const retenues = [...horsGabarit, ...dates.slice(dates.length - horodatages.length)].filter(
    (d): d is Date => d !== null && d.getTime() <= limite,
  );
  return retenues.reduce<Date | null>((plus, d) => (!plus || d > plus ? d : plus), null);
}

/**
 * Situe la page d'accueil par rapport au plan cible d'un site institutionnel (quatre questions de Hardy et Palermo,
 * fonctions de la grille de Kosmos). Ce qui n'est pas repéré est « non relevé », jamais « absent ».
 */
export function projeter({ html, base, constats, maintenant }: { html: string; base: URL; constats: Constat[]; maintenant: Date }): ElementCible[] {
  const doc = parse(html, { comment: false });
  const a = (cle: string) => constats.some((c) => c.cle === cle);
  const dependDuJavascript = a("contenu_javascript");

  const liens = doc.querySelectorAll("a");
  const memeSite = (u: URL) => u.hostname.replace(/^www\./, "") === base.hostname.replace(/^www\./, "");
  // Pour un lien interne, seul le chemin compte (jamais le nom de domaine, « ecole-… », « campus-… ») ;
  // pour un lien externe, seul son texte : les actualités d'un ministère ne sont pas celles du site.
  const interne = (href: string | undefined): URL | null => {
    if (!href || href.startsWith("#")) return null;
    try {
      const u = new URL(href, base);
      return /^https?:$/.test(u.protocol) && memeSite(u) ? u : null;
    } catch {
      return null;
    }
  };
  const chemin = (href: string | undefined) => {
    const u = interne(href);
    if (!u) return "";
    try {
      return decodeURIComponent(u.pathname + u.search).replace(/[-_/.?=&+]+/g, " ");
    } catch {
      return (u.pathname + u.search).replace(/[-_/.?=&+]+/g, " ");
    }
  };
  const cibles = [
    ...liens.map((l) => sansAccents(`${l.text} ${l.getAttribute("title") ?? ""} ${l.getAttribute("aria-label") ?? ""} ${chemin(l.getAttribute("href"))}`)),
    ...doc.querySelectorAll("h1, h2, h3").map((h) => sansAccents(h.text)),
  ];
  const trouve = (cle: string) => cibles.some((t) => MOTS[cle].test(t) && !EXCLUS[cle]?.test(t));
  const anglais =
    doc.querySelectorAll("link[hreflang]").some((l) => /^en\b/i.test(l.getAttribute("hreflang") ?? "")) ||
    liens.some((l) => /^(en|eng|english|anglais|version anglaise)$/i.test(l.text.trim()) || /^\/en(\/|$)/.test(interne(l.getAttribute("href"))?.pathname ?? ""));

  const menu = doc.querySelectorAll("nav, header").some((zone) => zone.querySelectorAll("a").filter((l) => interne(l.getAttribute("href"))).length >= 3);
  const logo =
    doc.querySelectorAll("header img").length > 0 ||
    doc.querySelectorAll("img").some((i) => /logo|embleme|armoiries|blason/.test(sansAccents(`${i.getAttribute("alt") ?? ""} ${i.getAttribute("src") ?? ""} ${i.getAttribute("class") ?? ""}`)));
  const recherche =
    doc.querySelectorAll('input[type="search"], [role="search"]').length > 0 ||
    doc.querySelectorAll("form").some((f) => /search|recherche/.test(sansAccents(f.getAttribute("action") ?? "")));
  const carte = doc.querySelectorAll("iframe").some((f) => /google\.[a-z.]+\/maps|maps\.google|openstreetmap/.test(f.getAttribute("src") ?? ""));
  const acces = trouve("acces") || carte;
  const coordonnees = a("coordonnees.trouvees");

  const corps = doc.querySelector("body") ?? doc;
  corps.querySelectorAll("script, style, noscript, template").forEach((el) => el.remove());
  const horodatages = doc.querySelectorAll("time[datetime]").map((t) => t.getAttribute("datetime") ?? "");
  // structuredText sépare les blocs : « Actualités</h2><p>10/08/2026 » ne colle pas les mots aux dates.
  const derniere = dateLaPlusRecente(sansAccents(corps.structuredText), horodatages, maintenant);

  const p = (ok: boolean): Marquage => (ok ? "present" : "non_releve");
  const elements: [Zone, string, Marquage, Record<string, string | number>?][] = [
    ["ou_suis_je", "nom", a("moteurs.sans_titre") ? "non_releve" : a("moteurs.titre_generique") ? "a_ameliorer" : "present"],
    ["ou_suis_je", "logo", p(logo)],
    ["ou_suis_je", "langues", !a("langue.absente") && anglais ? "present" : !a("langue.absente") || anglais ? "a_ameliorer" : "non_releve"],
    ["offre", "presentation", p(trouve("presentation"))],
    ["offre", "composantes", p(trouve("composantes"))],
    ["offre", "formations", p(trouve("formations"))],
    ["nouveautes", "actualites", p(trouve("actualites"))],
    [
      "nouveautes",
      "date_recente",
      !derniere ? "non_releve" : maintenant.getTime() - derniere.getTime() > FRAICHEUR_JOURS * JOUR_MS ? "a_ameliorer" : "present",
      derniere ? { date: `${deuxChiffres(derniere.getUTCDate())}/${deuxChiffres(derniere.getUTCMonth() + 1)}/${derniere.getUTCFullYear()}` } : undefined,
    ],
    ["chemins", "menu", p(menu)],
    ["chemins", "recherche", p(recherche)],
    ["chemins", "plan_du_site", p(trouve("plan_du_site"))],
    ["chemins", "contact_acces", coordonnees && acces ? "present" : coordonnees || acces ? "a_ameliorer" : "non_releve"],
    ["ouverture", "international", p(trouve("international"))],
    ["ouverture", "debouches", p(trouve("debouches"))],
    ["ouverture", "vie_etudiante", p(trouve("vie_etudiante"))],
    ["ouverture", "inscription", p(trouve("inscription"))],
    ["ouverture", "bibliotheque", p(trouve("bibliotheque"))],
    ["ouverture", "reseaux", a("reseaux.vides") || a("reseaux.casses") ? "a_ameliorer" : a("reseaux.valides") || a("reseaux.refuses") ? "present" : "non_releve"],
  ];

  return elements.map(([zone, cle, marquage, valeurs]) => {
    const vu = dependDuJavascript && cle !== "nom" && cle !== "langues" ? "non_releve" : marquage;
    return { zone, cle, marquage: vu, ...(valeurs && vu !== "non_releve" ? { valeurs } : {}) };
  });
}
