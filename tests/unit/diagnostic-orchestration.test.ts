import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import type { Lecture, OptionsLecture } from "@/lib/diagnostic/lecture";

vi.mock("server-only", () => ({}));
const { diagnostiquer } = await import("@/lib/diagnostic/diagnostiquer");
const { empreinteDe } = await import("@/lib/visiteur");

const complet = readFileSync(new URL("./exemples-diagnostic/complet.html", import.meta.url), "utf-8");
const page = (statut: number, typeContenu = "text/html; charset=utf-8", corps = complet): Lecture => ({
  ok: true, urlFinale: new URL("https://exemple.cm/"), statut, typeContenu, corps, octets: corps.length, dureeMs: 300, redirections: [],
});

function dependances(accueil: Lecture, permis: boolean | null = true) {
  const appels = { permis: [] as string[], lectures: [] as string[] };
  return {
    appels,
    dep: {
      ip: "41.202.219.1",
      sel: "sel-de-test",
      hotesAutorises: [],
      permis: async (e: string) => {
        appels.permis.push(e);
        return permis;
      },
      lire: async (url: URL, options: OptionsLecture) => {
        appels.lectures.push(`${options.methode ?? "GET"} ${url.href}`);
        return url.href === "https://exemple.cm/" ? accueil : page(200, "text/html", "");
      },
      maintenant: () => new Date("2026-12-09T13:05:00Z"),
    },
  };
}

describe("diagnostiquer", () => {
  it("une exception imprévue devient une erreur serveur, jamais une erreur brute", async () => {
    const { dep } = dependances(page(200));
    const r = await diagnostiquer("exemple.cm", "enseignement", { ...dep, lire: async () => { throw new Error("imprévu"); } });
    expect(r).toEqual({ statut: "erreur", message: "serveur" });
  });
  it("une adresse invalide est refusée avant de compter un essai", async () => {
    const { dep, appels } = dependances(page(200));
    expect(await diagnostiquer("ftp://x.cm", "enseignement", dep)).toEqual({ statut: "erreur", message: "adresse_invalide", champ: "adresse", detail: "protocole" });
    expect(appels.permis).toEqual([]);
  });

  it("au-delà de la limite, rien n'est lu", async () => {
    const { dep, appels } = dependances(page(200), false);
    expect(await diagnostiquer("exemple.cm", "enseignement", dep)).toEqual({ statut: "erreur", message: "trop_essais" });
    expect(appels.lectures).toEqual([]);
  });

  it("base injoignable : refus", async () => {
    const { dep } = dependances(page(200), null);
    expect(await diagnostiquer("exemple.cm", "enseignement", dep)).toEqual({ statut: "erreur", message: "serveur" });
  });

  it("un site qui refuse notre robot est « inaccessible », sans constat", async () => {
    const { dep } = dependances(page(403));
    expect(await diagnostiquer("exemple.cm", "enseignement", dep)).toEqual({ statut: "erreur", message: "inaccessible" });
    const { dep: dep2 } = dependances({ ok: false, raison: "delai" });
    expect(await diagnostiquer("exemple.cm", "enseignement", dep2)).toEqual({ statut: "erreur", message: "inaccessible" });
  });

  it("une adresse que le DNS ne trouve pas est « introuvable », sans constat", async () => {
    const { dep } = dependances({ ok: false, raison: "dns" });
    expect(await diagnostiquer("exemple.cm", "enseignement", dep)).toEqual({ statut: "erreur", message: "introuvable" });
  });

  it("laisse le temps à un site lent, et lit les actualités avant les liens", async () => {
    const { dep, appels } = dependances(page(200));
    const delais: number[] = [];
    const lire = async (url: URL, options: OptionsLecture) => {
      delais.push(options.delaiMs);
      return dep.lire(url, options);
    };
    await diagnostiquer("exemple.cm", "enseignement", { ...dep, lire });
    expect(delais[0]).toBeGreaterThan(11_000);
    expect(delais[1]).toBeGreaterThan(5_900);
    expect(appels.lectures[1]).toMatch(/^GET /);
  });

  it("un site suspendu ou en maintenance est signalé, sans constat", async () => {
    const attente = [
      page(200, "text/html", "<title>PlanetHoster - Suspendu</title><body>LE SITE INTERNET REVIENT DANS LES PLUS BREFS DÉLAIS.</body>"),
      page(403, "text/html", "<title>Account Suspended</title><body>Contact your hosting provider.</body>"),
      page(503, "text/html", "<title>Maintenance</title><body>Site en maintenance. Revenez dans une minute.</body>"),
      page(503, "text/html", "<title>Maintenance</title><body>Briefly unavailable for scheduled maintenance. Check back in a minute.</body>"),
    ];
    for (const accueil of attente) {
      const { dep, appels } = dependances(accueil);
      expect(await diagnostiquer("exemple.cm", "enseignement", dep)).toEqual({ statut: "erreur", message: "suspendu" });
      expect(appels.lectures).toHaveLength(1);
    }
  });

  it("une vraie page qui parle de maintenance ou de suspension est analysée", async () => {
    const longue = `<title>Institut de maintenance</title><body>${"Formation en maintenance industrielle, cours suspendus vendredi. ".repeat(8)}</body>`;
    for (const corps of [longue, "<title>Institut de maintenance industrielle</title><body><div id=app></div></body>"]) {
      const { dep } = dependances(page(200, "text/html", corps));
      expect(await diagnostiquer("exemple.cm", "enseignement", dep)).toMatchObject({ statut: "ok" });
    }
  });

  it("un DNS lent a droit à un deuxième essai", async () => {
    const { dep } = dependances(page(200));
    let essais = 0;
    const lire = async (url: URL, options: OptionsLecture): Promise<Lecture> => {
      if (url.href === "https://exemple.cm/" && ++essais === 1) return { ok: false, raison: "dns_delai" };
      return dep.lire(url, options);
    };
    expect(await diagnostiquer("exemple.cm", "enseignement", { ...dep, lire })).toMatchObject({ statut: "ok" });
  });

  it("un DNS toujours lent au deuxième essai donne « introuvable », sans troisième essai", async () => {
    const { dep, appels } = dependances({ ok: false, raison: "dns_delai" });
    expect(await diagnostiquer("exemple.cm", "enseignement", dep)).toEqual({ statut: "erreur", message: "introuvable" });
    expect(appels.lectures).toHaveLength(2);
  });

  it("une adresse qui n'est pas une page web est signalée", async () => {
    const { dep } = dependances(page(200, "image/png"));
    expect(await diagnostiquer("exemple.cm", "enseignement", dep)).toEqual({ statut: "erreur", message: "pas_html" });
  });

  it("cas nominal : constats, liens vérifiés, empreinte transmise", async () => {
    const { dep, appels } = dependances(page(200));
    const r = await diagnostiquer("exemple.cm", "enseignement", dep);
    expect(r).toMatchObject({ statut: "ok", adresse: "https://exemple.cm/", analyseLe: "2026-12-09T13:05:00.000Z" });
    if (r.statut === "ok") {
      expect(r.constats.find((c) => c.cle === "temps.mesure")).toBeDefined();
      expect(r.projection).toHaveLength(18);
      const aspects = r.constats.map((c) => c.aspect);
      expect(aspects.indexOf("nom")).toBe(aspects.lastIndexOf("domaine") + 1);
      expect(r.projection.find((e) => e.cle === "formations")?.marquage).toBe("present");
    }
    expect(appels.permis).toEqual([empreinteDe("41.202.219.1", "sel-de-test")]);
    expect(appels.lectures[0]).toBe("GET https://exemple.cm/");
    expect(appels.lectures).toContain("HEAD https://www.facebook.com/exemple");
    expect(appels.lectures).toContain("HEAD https://exemple.cm/formations");
  });

  it("mesure la fréquence de mise à jour par le flux et le plan du site, sans bloquer si ce dernier manque", async () => {
    const { dep, appels } = dependances(page(200));
    const flux = '<rss><channel><item><pubDate>Mon, 30 Nov 2026 09:00:00 +0100</pubDate></item></channel></rss>';
    const lire = async (url: URL, options: OptionsLecture): Promise<Lecture> => {
      if (url.href === "https://exemple.cm/sitemap.xml") return { ok: false, raison: "delai" };
      if (url.href === "https://exemple.cm/feed/") return page(200, "application/rss+xml", flux);
      return dep.lire(url, options);
    };
    const r = await diagnostiquer("exemple.cm", "enseignement", { ...dep, lire: async (url: URL, options: OptionsLecture) => (appels.lectures.push(`${options.methode ?? "GET"} ${url.href}`), lire(url, options)) });
    expect(appels.lectures).toEqual(expect.arrayContaining(["GET https://exemple.cm/feed/", "GET https://exemple.cm/sitemap.xml"]));
    if (r.statut !== "ok") throw new Error(r.statut);
    expect(r.constats.find((c) => c.aspect === "actualisation")).toMatchObject({ cle: "actualisation.publications_rares", appreciation: "a_noter", valeurs: { date: "30/11/2026", n: 1 } });
  });

  it("un flux en erreur 404 n'est pas lu comme un flux", async () => {
    const { dep } = dependances(page(200));
    const r = await diagnostiquer("exemple.cm", "enseignement", {
      ...dep,
      lire: async (url: URL, options: OptionsLecture) =>
        url.pathname === "/feed/" ? { ...page(404, "text/html", "<item><pubDate>Mon, 30 Nov 2026 09:00:00 +0100</pubDate></item>"), urlFinale: url } : dep.lire(url, options),
    });
    if (r.statut !== "ok") throw new Error(r.statut);
    expect(r.constats.find((c) => c.aspect === "actualisation")?.cle).toBe("actualisation.non_relevee");
  });
});

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const WOFF2 = Buffer.from("wOF2-police-de-test");
const binaire = (donnees: Buffer, typeContenu: string): Lecture => ({ ...(page(200, typeContenu, "") as Lecture & { ok: true }), octets: donnees.length, donnees });
const ACCUEIL_CHARTE = `<!doctype html><html lang="fr"><head><title>LocaVite</title><meta name="theme-color" content="#2E7D6B">
<link rel="stylesheet" href="/s.css"></head><body><header><img src="/logo.png" alt="LocaVite"><nav><a href="/annonces">Annonces</a></nav></header>
<p>${"Des logements à louer partout au Cameroun, vérifiés par notre équipe. ".repeat(5)}</p></body></html>`;

function depCharte(fichiers: Record<string, () => Lecture>) {
  const { dep } = dependances(page(200, "text/html; charset=utf-8", ACCUEIL_CHARTE));
  return { ...dep, lire: async (url: URL, options: OptionsLecture) => (fichiers[url.pathname] ?? (() => null))() ?? dep.lire(url, options) };
}

describe("type de site et charte", () => {
  it("un type absent ou inconnu est refusé sur le champ, sans user d'essai", async () => {
    const { dep } = dependances(page(200));
    const permis = vi.fn();
    expect(await diagnostiquer("exemple.cm", "autre", { ...dep, permis })).toEqual({ statut: "erreur", message: "type_invalide", champ: "type" });
    expect(await diagnostiquer("exemple.cm", "", { ...dep, permis })).toEqual({ statut: "erreur", message: "type_invalide", champ: "type" });
    expect(permis).not.toHaveBeenCalled();
  });

  it("rend le type, le contenu repris et la charte : couleurs, police et logo en data:", async () => {
    const r = await diagnostiquer("exemple.cm", "plateforme", depCharte({
      "/s.css": () => page(200, "text/css", '@font-face{font-family:"Poppins";src:url(/p.woff2) format("woff2")} body{font-family:Poppins,sans-serif} a{color:#c81e28}'),
      "/p.woff2": () => binaire(WOFF2, "font/woff2"),
      "/logo.png": () => binaire(PNG, "image/png"),
    }));
    if (r.statut !== "ok") throw new Error(r.statut);
    expect(r).toMatchObject({ type: "plateforme", charte: { principale: "#2e7d6b", secondaires: ["#c81e28"], police: { nom: "Poppins", generique: "sans-serif" } } });
    expect(r.charte.police.dataUrl).toBe(`data:font/woff2;base64,${WOFF2.toString("base64")}`);
    expect(r.charte.logo).toBe(`data:image/png;base64,${PNG.toString("base64")}`);
    expect(r.contenu).toMatchObject({ nom: "LocaVite", menu: ["Annonces"] });
    expect(r.projection.find((e) => e.cle === "annonces")).toMatchObject({ marquage: "present", extrait: "Annonces" });
  });

  it("une police Google Fonts est lue en deux temps", async () => {
    const r = await diagnostiquer("exemple.cm", "entreprise", depCharte({
      "/s.css": () => page(200, "text/css", "@import url('https://fonts.googleapis.com/css2?family=Lato'); body{font-family:Lato,sans-serif}"),
      "/css2": () => page(200, "text/css", "@font-face{font-family:'Lato';src:url(https://fonts.gstatic.com/s/lato/v1/a.ttf) format('truetype')}"),
      "/s/lato/v1/a.ttf": () => binaire(Buffer.from([0, 1, 0, 0, 7, 7]), "font/ttf"),
    }));
    if (r.statut !== "ok") throw new Error(r.statut);
    expect(r.charte.police).toMatchObject({ nom: "Lato", dataUrl: expect.stringMatching(/^data:font\/ttf;base64,/) });
  });

  it("une feuille trop lourde, un logo qui est une page HTML, une police introuvable : le diagnostic aboutit sans eux", async () => {
    const r = await diagnostiquer("exemple.cm", "entreprise", {
      ...depCharte({
        "/s.css": () => ({ ok: false, raison: "trop_lourd" }),
        "/logo.png": () => binaire(Buffer.from("<!doctype html><h1>Introuvable</h1>"), "image/png"),
      }),
    });
    if (r.statut !== "ok") throw new Error(r.statut);
    expect(r.charte).toEqual({ principale: "#2e7d6b", secondaires: [], police: { nom: null, dataUrl: null, generique: "sans-serif" }, logo: null });
  });

  it("un fichier de charte sur un port inhabituel n'est pas demandé", async () => {
    const lus: string[] = [];
    const d = depCharte({});
    const accueil = page(200, "text/html; charset=utf-8", ACCUEIL_CHARTE.replace("/s.css", "http://autre.cm:25/s.css").replace("/logo.png", "http://x:y@autre.cm/logo.png"));
    await diagnostiquer("exemple.cm", "entreprise", { ...d, lire: async (url: URL, o: OptionsLecture) => (lus.push(url.href), url.href === "https://exemple.cm/" ? accueil : d.lire(url, o)) });
    expect(lus.filter((u) => u.includes("autre.cm"))).toEqual([]);
  });

  it("une panne dans la lecture de la charte n'ôte que la charte", async () => {
    const accueil = page(200, "text/html; charset=utf-8", ACCUEIL_CHARTE);
    const d = depCharte({});
    // Une feuille dont la lecture lève une exception imprévue.
    const r = await diagnostiquer("exemple.cm", "entreprise", { ...d, lire: async (url: URL, o: OptionsLecture) => {
      if (url.pathname === "/s.css") throw new Error("imprévu");
      return url.href === "https://exemple.cm/" ? accueil : d.lire(url, o);
    } });
    if (r.statut !== "ok") throw new Error(r.statut);
    expect(r.charte).toEqual({ principale: null, secondaires: [], police: { nom: null, dataUrl: null, generique: "sans-serif" }, logo: null });
  });

  it("une feuille qui n'est pas du CSS est ignorée", async () => {
    const r = await diagnostiquer("exemple.cm", "entreprise", depCharte({ "/s.css": () => page(200, "text/html", "<p style='color:#c81e28'>Erreur</p>") }));
    if (r.statut !== "ok") throw new Error(r.statut);
    expect(r.charte.secondaires).toEqual([]);
  });
});

describe("empreinteDe", () => {
  it("est stable, fait 64 caractères et ne contient pas l'IP", () => {
    const e = empreinteDe("1.2.3.4", "sel");
    expect(e).toBe(empreinteDe("1.2.3.4", "sel"));
    expect(e).toMatch(/^[0-9a-f]{64}$/);
    expect(e).not.toContain("1.2.3.4");
    expect(empreinteDe("1.2.3.4", "autre")).not.toBe(e);
  });
});
