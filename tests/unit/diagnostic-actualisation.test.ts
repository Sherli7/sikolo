import { describe, expect, it } from "vitest";
import { constatActualisation, sourcesActualisation } from "@/lib/diagnostic/actualisation";

const MAINTENANT = new Date("2026-12-14T10:00:00Z");
const BASE = new URL("https://exemple.cm/");
const rss = (...dates: string[]) =>
  `<?xml version="1.0"?><rss version="2.0"><channel><title>Actualités</title><pubDate>Mon, 14 Dec 2026 08:00:00 +0000</pubDate>${dates
    .map((d) => `<item><title>Article</title><pubDate>${d}</pubDate></item>`)
    .join("")}</channel></rss>`;
const plan = (...dates: string[]) => `<?xml version="1.0"?><urlset>${dates.map((d) => `<url><loc>https://exemple.cm/p</loc><lastmod>${d}</lastmod></url>`).join("")}</urlset>`;

describe("sourcesActualisation", () => {
  it("prend le flux déclaré par l'accueil et le plan du site", () => {
    const html = '<html><head><link rel="alternate" type="application/rss+xml" title="Flux" href="/actualites/flux.xml"></head></html>';
    expect(sourcesActualisation(html, BASE).map((u) => u.href)).toEqual(["https://exemple.cm/actualites/flux.xml", "https://exemple.cm/sitemap.xml"]);
  });

  it("essaie /feed/ quand l'accueil ne déclare aucun flux", () => {
    expect(sourcesActualisation("<html></html>", BASE).map((u) => u.href)).toEqual(["https://exemple.cm/feed/", "https://exemple.cm/sitemap.xml"]);
  });
});

describe("constatActualisation", () => {
  it("un flux récent avec au moins 3 publications en 90 jours est un appui", () => {
    const c = constatActualisation({ flux: rss("Tue, 02 Dec 2026 09:00:00 +0100", "Mon, 10 Nov 2026 09:00:00 +0100", "Mon, 20 Oct 2026 09:00:00 +0100", "Mon, 10 Aug 2026 09:00:00 +0100"), plan: null, maintenant: MAINTENANT });
    expect(c).toEqual({ aspect: "actualisation", cle: "actualisation.publications_recentes", appreciation: "appui", critere: "qualite_contenu", valeurs: { date: "02/12/2026", n: 3 } });
  });

  it("une ou deux publications seulement en 90 jours sont à noter", () => {
    const c = constatActualisation({ flux: rss("Tue, 02 Dec 2026 09:00:00 +0100", "Mon, 10 Nov 2026 09:00:00 +0100", "Mon, 10 Aug 2026 09:00:00 +0100"), plan: null, maintenant: MAINTENANT });
    expect(c).toEqual({ aspect: "actualisation", cle: "actualisation.publications_rares", appreciation: "a_noter", critere: "qualite_contenu", valeurs: { date: "02/12/2026", n: 2 } });
  });

  it("un flux dont la dernière publication date de plus de 90 jours est une limite, même si le plan du site est récent", () => {
    const c = constatActualisation({ flux: rss("Mon, 10 Aug 2026 09:00:00 +0100"), plan: plan("2026-12-10", "2026-11-02"), maintenant: MAINTENANT });
    expect(c).toMatchObject({ cle: "actualisation.publications_anciennes", appreciation: "limite", valeurs: { date: "10/08/2026" } });
  });

  it("lit un flux Atom", () => {
    const atom = '<feed xmlns="http://www.w3.org/2005/Atom"><entry><updated>2026-12-01T10:00:00Z</updated></entry></feed>';
    expect(constatActualisation({ flux: atom, plan: null, maintenant: MAINTENANT })).toMatchObject({ cle: "actualisation.publications_rares", valeurs: { date: "01/12/2026", n: 1 } });
  });

  it("sans flux daté, se rabat sur le plan du site", () => {
    expect(constatActualisation({ flux: "<html><body>Page introuvable</body></html>", plan: plan("2026-12-10", "2026-03-02"), maintenant: MAINTENANT })).toMatchObject({
      cle: "actualisation.modification_recente", appreciation: "appui", valeurs: { date: "10/12/2026" },
    });
    expect(constatActualisation({ flux: null, plan: plan("2025-05-10T08:00:00+00:00", "2025-03-02"), maintenant: MAINTENANT })).toMatchObject({
      cle: "actualisation.modification_ancienne", appreciation: "limite", valeurs: { date: "10/05/2025" },
    });
  });

  it("ignore un plan du site dont toutes les dates sont identiques (date de génération)", () => {
    expect(constatActualisation({ flux: null, plan: plan("2026-12-14", "2026-12-14", "2026-12-14"), maintenant: MAINTENANT })).toMatchObject({
      cle: "actualisation.non_relevee", appreciation: "non_verifie",
    });
  });

  it("ignore les dates illisibles ou trop loin dans le futur ; rien de daté donne non relevé", () => {
    expect(constatActualisation({ flux: rss("bientôt", "Fri, 12 Mar 2027 09:00:00 +0100"), plan: null, maintenant: MAINTENANT })).toMatchObject({ cle: "actualisation.non_relevee" });
    expect(constatActualisation({ flux: null, plan: null, maintenant: MAINTENANT })).toEqual({
      aspect: "actualisation", cle: "actualisation.non_relevee", appreciation: "non_verifie", critere: "qualite_contenu",
    });
  });
});
