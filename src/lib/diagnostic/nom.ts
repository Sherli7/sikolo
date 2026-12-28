import { parse } from "node-html-parser";
import { TITRES_GENERIQUES, type Constat } from "./constats";

export type SourceNom = "titre" | "site" | "logo" | "pied";
export type NomReleve = { source: SourceNom; texte: string; sigle: boolean };

/** Mots qui font d'un relevé le nom d'une institution (comparés sans accents ni casse). */
const INSTITUTION =
  /\b(universites?|universit(y|ies)|ecoles?|schools?|instituts?|institutes?|facultes?|facult(y|ies)|ministeres?|ministry|lycees?|colleges?|academies?|academy|centres?|centers?|agences?|agency|offices?|mairies?|communes?|conseils?|councils?|chambres?|hopitaux|hopital|hospital|fondations?|foundation|associations?|societes?|delegations?|directions?|prefectures?|regions?|assemblees?|polytechniques?|campus|cabinets?|tribunal|cours)\b/;
/** Tournures d'une devise qui cite l'institution sans la nommer (« … c'est son université », « Votre université … »). */
const DEVISE = /^(une?|an?)\s|\bc['’]est\b|\b(nous|vous|notre|nos|votre|vos|we|our|your)\b/;
const SEPARATEURS = /\s+[|–—\-·•:»«]\s+|\s*\|\s*/;

const sansAccents = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const espaces = (s: string) => s.replace(/\s+/g, " ").trim();

function estSigle(texte: string): boolean {
  if (!/^[\p{L}.&]{2,10}$/u.test(texte)) return false;
  const lettres = texte.replace(/[^\p{L}]/gu, "");
  const majuscules = lettres.replace(/[^\p{Lu}]/gu, "").length;
  return majuscules >= 2 && majuscules * 2 >= lettres.length;
}

/** Retire le décor autour d'un nom : « Logo de », « Bienvenue à », « Tous droits réservés », ponctuation finale. */
function nettoyer(texte: string): string {
  return espaces(texte)
    .replace(/^(logo|emblème|embleme)\s*(de l['’]|de la|des|du|de|d['’])?\s*/i, "")
    .replace(/^bienvenue\s*(à l['’]|à la|au|aux|à|sur le site de l['’]|sur le site de la|sur le site du|sur le site de|sur)?\s*/i, "")
    .replace(/\s*(tous droits réservés|all rights reserved)\.?$/i, "")
    .replace(/^[\s.,;:–-]+|[\s.,;:–-]+$/g, "");
}

const estNom = (texte: string) => INSTITUTION.test(sansAccents(texte)) && !DEVISE.test(sansAccents(texte));

/** Un texte relevé donne un nom complet, un sigle (y compris entre parenthèses), ou rien. */
function noms(source: SourceNom, brut: string): NomReleve[] {
  const trouves: NomReleve[] = [];
  const sigles = [...brut.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].trim()).filter(estSigle);
  const texte = nettoyer(brut.replace(/\([^)]*\)/g, " "));
  if (estSigle(texte)) trouves.push({ source, texte, sigle: true });
  else if (estNom(texte)) trouves.push({ source, texte, sigle: false });
  for (const s of sigles) trouves.push({ source, texte: s, sigle: true });
  return trouves;
}

const comparable = (texte: string) =>
  espaces(sansAccents(texte).replace(/['’]/g, " ").replace(/[^\p{L}\p{N} ]/gu, " ").replace(/\b(site officiel|officiel(le)?|bienvenue)\b/g, " "));

/**
 * Texte court qui n'a ni mot d'institution ni forme de sigle (« GPE CAMEROUN ») : il ne compte comme nom
 * que si au moins deux sources le reprennent, jamais seul.
 */
function candidat(source: SourceNom, brut: string): { source: SourceNom; texte: string } | null {
  const texte = nettoyer(brut.replace(/\([^)]*\)/g, " "));
  const mots = texte.split(" ").length;
  return texte.length >= 3 && mots <= 6 && !TITRES_GENERIQUES.test(texte) && !estSigle(texte) && !INSTITUTION.test(sansAccents(texte)) ? { source, texte } : null;
}

/** Relève, sur la page d'accueil, les façons dont le site nomme l'institution. */
export function releverNoms(html: string): NomReleve[] {
  const doc = parse(html, { comment: false });
  const releves: NomReleve[] = [];
  const candidats: { source: SourceNom; texte: string }[] = [];
  const relever = (source: SourceNom, brut: string) => {
    const trouves = noms(source, brut);
    releves.push(...trouves);
    const c = trouves.length === 0 ? candidat(source, brut) : null;
    if (c) candidats.push(c);
  };

  for (const partie of (doc.querySelector("title")?.text ?? "").split(SEPARATEURS)) relever("titre", partie);

  for (const selecteur of ['meta[property="og:site_name"]', 'meta[name="application-name"]']) {
    const contenu = doc.querySelector(selecteur)?.getAttribute("content");
    if (contenu) relever("site", contenu);
  }

  const logo =
    doc.querySelectorAll("header img").find((i) => i.getAttribute("alt")?.trim()) ??
    doc.querySelectorAll("img").find((i) => /logo|embl[eè]me|armoiries|blason/i.test(`${i.getAttribute("alt") ?? ""} ${i.getAttribute("src") ?? ""} ${i.getAttribute("class") ?? ""}`) && i.getAttribute("alt")?.trim());
  if (logo) relever("logo", logo.getAttribute("alt") ?? "");

  const pied = espaces(doc.querySelectorAll("footer").map((f) => f.text).join(" "));
  const droits = /(?:©|&copy;|copyright)\s*(?:\d{4}\s*(?:[-–]\s*\d{4})?\s*)?[,–-]?\s*(.+?)(?:\.\s|\.$|\||$)/i.exec(pied);
  if (droits) relever("pied", droits[1]);

  for (const c of candidats) {
    const repris = candidats.some((autre) => autre.source !== c.source && comparable(autre.texte) === comparable(c.texte));
    if (repris) releves.push({ source: c.source, texte: c.texte, sigle: false });
  }
  return releves;
}

/** Juge la cohérence du nom : variantes, sigle seul ou écrit de plusieurs façons, nom constant — jamais interprété au-delà. */
export function constatNom(releves: NomReleve[]): Constat {
  const constat = (cle: string, appreciation: Constat["appreciation"], valeurs?: Constat["valeurs"]): Constat => ({
    aspect: "nom",
    cle: `nom.${cle}`,
    appreciation,
    critere: "coherence",
    ...(valeurs ? { valeurs } : {}),
  });

  const groupes: { cle: string; texte: string; sources: SourceNom[] }[] = [];
  for (const r of releves.filter((r) => !r.sigle)) {
    const cle = comparable(r.texte);
    const groupe = groupes.find((g) => g.cle.includes(cle) || cle.includes(g.cle));
    if (groupe) {
      if (!groupe.sources.includes(r.source)) groupe.sources.push(r.source);
    } else groupes.push({ cle, texte: r.texte, sources: [r.source] });
  }
  const sigles = [...new Set(releves.filter((r) => r.sigle).map((r) => r.texte))];

  if (groupes.length > 1) return constat("variantes", "a_noter", { noms: groupes.map((g) => g.texte).join("|") });
  if (groupes.length === 0) return sigles.length ? constat("sigle_seul", "limite", { sigle: sigles[0] }) : constat("non_releve", "non_verifie");
  if (sigles.length > 1) return constat("sigles_differents", "a_noter", { noms: sigles.join("|") });
  const [nom] = groupes;
  return nom.sources.length > 1
    ? constat("coherent", "appui", { nom: nom.texte, sources: nom.sources.join(",") })
    : constat("une_source", "a_noter", { nom: nom.texte, source: nom.sources[0] });
}
