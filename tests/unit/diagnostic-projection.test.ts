import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { etablirConstats } from "@/lib/diagnostic/constats";
import { extraire } from "@/lib/diagnostic/extraction";
import { projeter, type ElementCible } from "@/lib/diagnostic/projection";
import { estTypeSite, TYPES_SITE, type TypeSite } from "@/lib/diagnostic/types-site";

const BASE = new URL("https://exemple.cm/");
const exemple = (nom: string) => readFileSync(new URL(`./exemples-diagnostic/${nom}.html`, import.meta.url), "utf-8");

function projection(html: string, maintenant = new Date("2026-12-14T10:00:00Z"), type: TypeSite = "enseignement"): ElementCible[] {
  const extraits = extraire(html, BASE);
  const constats = etablirConstats({
    urlSaisie: BASE,
    lecture: { ok: true, urlFinale: BASE, statut: 200, typeContenu: "text/html", corps: html, octets: html.length, dureeMs: 100, redirections: [] },
    extraits,
    reseaux: extraits.reseaux.filter((r) => !r.vide).map((r) => ({ url: r.href, etat: "ok" as const })),
    internes: extraits.liensInternes.map((u) => ({ url: u.href, etat: "ok" as const })),
  });
  return projeter({ html, base: BASE, constats, maintenant, type });
}
const marquage = (p: ElementCible[], cle: string) => p.find((e) => e.cle === cle)?.marquage;

const CLES = [
  "nom", "logo", "langues", "presentation", "composantes", "formations", "actualites", "date_recente", "menu",
  "recherche", "plan_du_site", "contact_acces", "international", "debouches", "vie_etudiante", "inscription", "bibliotheque", "reseaux",
];

describe("projeter selon le type de site", () => {
  it("le type enseignement garde l'ordre et les repérages actuels", () => {
    expect(projection(exemple("institution"), undefined, "enseignement").map((e) => e.cle)).toEqual(CLES);
  });

  it("une plateforme est jugée sur son propre plan", () => {
    const p = projection(exemple("plateforme"), undefined, "plateforme");
    expect(p.filter((e) => e.zone === "offre").map((e) => e.cle)).toEqual(["fonctionnement", "annonces", "application"]);
    expect(p.filter((e) => e.zone === "ouverture").map((e) => e.cle)).toEqual(["compte", "publier", "aide", "conditions", "reseaux"]);
    expect(marquage(p, "application")).toBe("present");
    expect(p.find((e) => e.cle === "annonces")?.extrait).toBe("Toutes les annonces");
    expect(marquage(p, "publier")).toBe("present");
    expect(marquage(p, "compte")).toBe("non_releve");
    expect(p.some((e) => e.cle === "formations")).toBe(false);
  });

  it("blog compte comme actualités", () => {
    expect(marquage(projection(`<html><body><a href="/blog">Blog</a><p>${"Texte de la page. ".repeat(20)}</p></body></html>`, undefined, "entreprise"), "actualites")).toBe("present");
  });

  it.each(TYPES_SITE)("le plan %s finit par les réseaux sociaux et n'a pas de clé en double", (type) => {
    const cles = projection(exemple("institution"), undefined, type).map((e) => e.cle);
    expect(cles.at(-1)).toBe("reseaux");
    expect(new Set(cles).size).toBe(cles.length);
  });

  it("estTypeSite refuse un type inconnu", () => {
    expect(estTypeSite("plateforme")).toBe(true);
    expect(estTypeSite("autre")).toBe(false);
    expect(estTypeSite(undefined)).toBe(false);
  });
});

describe("projeter", () => {
  it("une page d'institution complète remplit tout le plan cible, dans l'ordre", () => {
    const p = projection(exemple("institution"));
    expect(p.map((e) => e.cle)).toEqual(CLES);
    expect(p.filter((e) => e.marquage !== "present").map((e) => e.cle)).toEqual([]);
    expect(p.find((e) => e.cle === "date_recente")?.valeurs).toEqual({ date: "02/12/2026" });
    expect(p.find((e) => e.cle === "nom")?.zone).toBe("ou_suis_je");
    expect(p.find((e) => e.cle === "reseaux")?.zone).toBe("ouverture");
  });

  it("des actualités de plus de 90 jours sont à améliorer", () => {
    const p = projection(exemple("institution"), new Date("2027-06-01T10:00:00Z"));
    expect(p.find((e) => e.cle === "date_recente")).toMatchObject({ marquage: "a_ameliorer", valeurs: { date: "02/12/2026" } });
  });

  it("une page lacunaire : à améliorer ou non relevé, jamais absent", () => {
    const p = projection(exemple("lacunaire"));
    expect(marquage(p, "nom")).toBe("a_ameliorer");
    for (const cle of ["composantes", "actualites", "recherche", "plan_du_site", "inscription", "date_recente"]) expect(marquage(p, cle), cle).toBe("non_releve");
    expect(marquage(p, "reseaux")).toBe("a_ameliorer");
    expect(new Set(p.map((e) => e.marquage))).not.toContain("absent");
  });

  it("une page chargée par JavaScript : tout ce qui dépend du contenu est non relevé", () => {
    const p = projection(exemple("javascript"));
    expect(p.filter((e) => e.marquage !== "non_releve").map((e) => e.cle).sort()).toEqual(["langues", "nom"]);
  });

  it("repère les mots-clés sans accents ni casse, dans le texte ou l'adresse", () => {
    const html = `<html lang="fr"><head><title>Institut X</title></head><body>${"Texte de présentation de l'institut. ".repeat(10)}
      <a href="/news">ACTUALITES</a> <a href="/vie-etudiante">Campus</a></body></html>`;
    const p = projection(html);
    expect(marquage(p, "actualites")).toBe("present");
    expect(marquage(p, "vie_etudiante")).toBe("present");
  });

  it("ne prend pas le domaine ni les mots voisins pour des éléments du plan", () => {
    const html = `<html lang="fr"><head><title>École normale</title></head><body>${"Texte de présentation. ".repeat(12)}
      <nav><a href="https://www.ecole-normale.cm/">Accueil</a>
      <a href="https://www.ecole-normale.cm/emploi-du-temps">Emploi du temps</a>
      <a href="/newsletter">Inscription à la newsletter</a>
      <a href="/catalogue-des-formations">Catalogue des formations</a>
      <a href="/nous-joindre">Communiquez avec nous</a>
      <a href="https://www.campusfrance.org/fr/actualites">Campus France</a></nav></body></html>`;
    const p = projeter({ html, base: new URL("https://www.ecole-normale.cm/"), constats: [], maintenant: new Date("2026-12-14T10:00:00Z"), type: "enseignement" });
    for (const cle of ["composantes", "vie_etudiante", "debouches", "inscription", "bibliotheque", "actualites"]) expect(marquage(p, cle), cle).toBe("non_releve");
    expect(marquage(p, "formations")).toBe("present");
  });

  it("n'exige une version anglaise que pour marquer les langues présentes", () => {
    const sansAnglais = `<html lang="fr"><head><title>Institut X</title><link rel="alternate" hreflang="fr" href="/"><link rel="alternate" hreflang="x-default" href="/"></head><body>${"Texte. ".repeat(40)}<a href="/fr/">FR</a></body></html>`;
    expect(marquage(projection(sansAnglais), "langues")).toBe("a_ameliorer");
    const avecAnglais = sansAnglais.replace('<a href="/fr/">FR</a>', '<a href="/en/">English</a>');
    expect(marquage(projection(avecAnglais), "langues")).toBe("present");
  });

  it("ignore la date du jour affichée par le gabarit", () => {
    const html = `<html><head><title>Institut X</title></head><body><header>Lundi 14 décembre 2026</header>${"Texte. ".repeat(40)}<h2>Actualités</h2><p>10/08/2026</p></body></html>`;
    expect(projection(html).find((e) => e.cle === "date_recente")).toMatchObject({ marquage: "a_ameliorer", valeurs: { date: "10/08/2026" } });
  });

  it("reconnaît trois formats de date et ignore une date trop lointaine dans le futur", () => {
    const page = (dates: string) => `<html><head><title>Institut X</title></head><body>${"Texte. ".repeat(40)}<h2>Actualités</h2>${dates}</body></html>`;
    expect(projection(page("<p>10/08/2026</p>")).find((e) => e.cle === "date_recente")?.valeurs).toEqual({ date: "10/08/2026" });
    expect(projection(page("<p>Publié le 10 août 2026</p>")).find((e) => e.cle === "date_recente")?.valeurs).toEqual({ date: "10/08/2026" });
    expect(projection(page('<time datetime="2026-08-10">hier</time>')).find((e) => e.cle === "date_recente")?.valeurs).toEqual({ date: "10/08/2026" });
    expect(projection(page("<p>10/08/2026</p><p>Colloque du 12/05/2027</p>")).find((e) => e.cle === "date_recente")?.valeurs).toEqual({ date: "10/08/2026" });
  });

  it("une médiathèque (galerie de médias) n'est pas prise pour une bibliothèque", () => {
    const html = `<html lang="fr"><head><title>Programme X</title></head><body>${"Texte de présentation. ".repeat(12)}<nav><a href="/mediatheque">Médiathèque</a><a href="/e-campus">E-Campus</a></nav></body></html>`;
    const p = projeter({ html, base: new URL("https://www.programme-x.cm/"), constats: [], maintenant: new Date("2026-12-14T10:00:00Z"), type: "enseignement" });
    expect(marquage(p, "bibliotheque")).toBe("non_releve");
  });

  it("relève les équivalents d'un programme de formation : départements, partenaires étrangers, auditeurs", () => {
    const html = `<html lang="fr"><head><title>Programme X</title></head><body>${"Texte de présentation. ".repeat(12)}<nav>
      <a href="/pole-management">Pôle management public</a>
      <a href="/partenaires">Nos partenaires étrangers</a>
      <a href="/auditeurs">Nos auditeurs</a></nav></body></html>`;
    const p = projeter({ html, base: new URL("https://www.programme-x.cm/"), constats: [], maintenant: new Date("2026-12-14T10:00:00Z"), type: "enseignement" });
    for (const cle of ["composantes", "international", "vie_etudiante"]) expect(marquage(p, cle), cle).toBe("present");
  });
});

