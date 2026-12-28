import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { hotesDeTest, lireSansDanger, type Resoudre } from "@/lib/diagnostic/lecture";

let serveur: Server;
let hote: string;
const options = () => ({ delaiMs: 2000, tailleMax: 2_000_000, hotesAutorises: [hote] });
const url = (chemin: string) => new URL(`http://${hote}${chemin}`);

beforeAll(async () => {
  serveur = createServer((req, res) => {
    const chemin = req.url ?? "/";
    const saut = /^\/saut\/(\d+)$/.exec(chemin);
    if (saut) {
      const n = Number(saut[1]);
      res.writeHead(302, { Location: n > 0 ? `/saut/${n - 1}` : "/page" }).end();
    } else if (chemin === "/page") {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" }).end("<title>Accueil</title>");
    } else if (chemin === "/vers-interne") {
      const { port } = serveur.address() as AddressInfo;
      res.writeHead(301, { Location: `http://127.0.0.2:${port}/page` }).end();
    } else if (chemin === "/logo") {
      res.writeHead(200, { "Content-Type": "image/png" }).end(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0x00]));
    } else if (chemin === "/lourde") {
      res.writeHead(200, { "Content-Type": "text/html" }).end("x".repeat(3_000_000));
    } else if (chemin === "/lente") {
      setTimeout(() => res.writeHead(200, { "Content-Type": "text/html" }).end("lente"), 2000);
    } else if (chemin === "/coupee") {
      res.writeHead(200, { "Content-Type": "text/html", "Content-Length": "5000" });
      res.write("<title>Coup", () => res.socket?.destroy());
    } else if (chemin === "/latin1-entete") {
      res.writeHead(200, { "Content-Type": "text/html; charset=iso-8859-1" }).end(Buffer.from("<title>Université</title>", "latin1"));
    } else if (chemin === "/latin1-meta") {
      res.writeHead(200, { "Content-Type": "text/html" }).end(Buffer.from('<meta charset="iso-8859-1"><title>Université</title>', "latin1"));
    } else {
      res.writeHead(404).end();
    }
  });
  await new Promise<void>((ok) => serveur.listen(0, "127.0.0.1", ok));
  hote = `127.0.0.1:${(serveur.address() as AddressInfo).port}`;
});

afterAll(() => new Promise<void>((ok) => serveur.close(() => ok())));

describe("lireSansDanger", () => {
  it("échoue sans attendre quand la connexion est coupée pendant la lecture", async () => {
    const debut = Date.now();
    const lecture = await Promise.race([
      lireSansDanger(url("/coupee"), { ...options(), delaiMs: 1000 }),
      new Promise((ok) => setTimeout(() => ok("bloquée"), 3000)),
    ]);
    expect(lecture).toEqual({ ok: false, raison: "connexion" });
    expect(Date.now() - debut).toBeLessThan(1500);
  });

  it("refuse une adresse interne qui n'est pas un hôte de test", async () => {
    expect(await lireSansDanger(url("/page"), { delaiMs: 2000, tailleMax: 2_000_000 })).toEqual({ ok: false, raison: "interdite" });
  });

  it("lit une page HTML et mesure la réponse", async () => {
    const r = await lireSansDanger(url("/page"), options());
    expect(r).toMatchObject({ ok: true, statut: 200, corps: "<title>Accueil</title>" });
    if (r.ok) {
      expect(r.octets).toBe(22);
      expect(r.dureeMs).toBeGreaterThanOrEqual(0);
      expect(r.typeContenu).toContain("text/html");
    }
  });

  it("suit 5 redirections, pas 6", async () => {
    const cinq = await lireSansDanger(url("/saut/4"), options());
    expect(cinq).toMatchObject({ ok: true, statut: 200 });
    if (cinq.ok) expect(cinq.redirections).toHaveLength(5);
    expect(await lireSansDanger(url("/saut/5"), options())).toEqual({ ok: false, raison: "redirections" });
  });

  it("refuse une redirection vers une IP interne", async () => {
    expect(await lireSansDanger(url("/vers-interne"), options())).toEqual({ ok: false, raison: "interdite" });
  });

  it("refuse une IP interne écrite telle quelle, et un nom qui résout vers une IP interne", async () => {
    const o = { delaiMs: 2000, tailleMax: 1000 };
    expect(await lireSansDanger(new URL("http://169.254.169.254/latest/meta-data/"), o)).toEqual({ ok: false, raison: "interdite" });
    expect(await lireSansDanger(new URL("http://[::1]/"), o)).toEqual({ ok: false, raison: "interdite" });
    expect(await lireSansDanger(new URL("http://localhost/"), o)).toEqual({ ok: false, raison: "interdite" });
  });

  it("rend les octets bruts seulement sur demande", async () => {
    const brut = await lireSansDanger(url("/logo"), { ...options(), brut: true });
    expect(brut.ok && brut.donnees).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0xff, 0x00]));
    const texte = await lireSansDanger(url("/logo"), options());
    expect(texte.ok && "donnees" in texte).toBe(false);
    expect(await lireSansDanger(url("/logo"), { ...options(), brut: true, tailleMax: 5 })).toEqual({ ok: false, raison: "trop_lourd" });
  });

  it("s'arrête au-delà de la taille permise", async () => {
    expect(await lireSansDanger(url("/lourde"), options())).toEqual({ ok: false, raison: "trop_lourd" });
  });

  it("s'arrête au-delà du délai", async () => {
    expect(await lireSansDanger(url("/lente"), { ...options(), delaiMs: 500 })).toEqual({ ok: false, raison: "delai" });
  });

  it("décode le latin-1 annoncé par l'en-tête ou par la balise meta", async () => {
    for (const chemin of ["/latin1-entete", "/latin1-meta"]) {
      const r = await lireSansDanger(url(chemin), options());
      expect(r.ok && r.corps, chemin).toContain("Université");
    }
  });

  it("ne lit pas le corps d'une requête HEAD", async () => {
    const r = await lireSansDanger(url("/page"), { ...options(), methode: "HEAD" });
    expect(r).toMatchObject({ ok: true, statut: 200, corps: "" });
  });

  // Résolution DNS simulée : ces tests ne dépendent pas du réseau du poste.
  const refus = (code: string) =>
    ((_nom: string, _options: unknown, rappel: (e: Error) => void) => rappel(Object.assign(new Error(code), { code }))) as unknown as Resoudre;
  const muette = (() => {}) as unknown as Resoudre;
  const adresse = new URL("https://exemple.invalid/");

  it("signale un nom de domaine introuvable", async () => {
    expect(await lireSansDanger(adresse, { delaiMs: 3000, tailleMax: 1000 }, refus("ENOTFOUND"))).toEqual({ ok: false, raison: "dns" });
  });

  it("distingue une panne passagère du DNS d'un domaine inexistant", async () => {
    expect(await lireSansDanger(adresse, { delaiMs: 3000, tailleMax: 1000 }, refus("EAI_AGAIN"))).toEqual({ ok: false, raison: "dns_delai" });
  });

  it("distingue un DNS trop lent d'un site trop lent", async () => {
    expect(await lireSansDanger(adresse, { delaiMs: 50, tailleMax: 1000 }, muette)).toEqual({ ok: false, raison: "dns_delai" });
    expect(await lireSansDanger(url("/lente"), { ...options(), delaiMs: 200 })).toEqual({ ok: false, raison: "delai" });
  });
});

describe("hotesDeTest", () => {
  it("n'ouvre jamais d'exception sur Vercel", () => {
    expect(hotesDeTest({ DIAGNOSTIC_HOTES_TEST: "127.0.0.1:3201", VERCEL: "1", SIKOLO_E2E: "1" })).toEqual([]);
  });

  it("en production, seulement pour les tests de bout en bout", () => {
    expect(hotesDeTest({ DIAGNOSTIC_HOTES_TEST: "127.0.0.1:3201", NODE_ENV: "production" })).toEqual([]);
    expect(hotesDeTest({ DIAGNOSTIC_HOTES_TEST: "127.0.0.1:3201, localhost:3201", NODE_ENV: "production", SIKOLO_E2E: "1" })).toEqual([
      "127.0.0.1:3201",
      "localhost:3201",
    ]);
  });

  it("vide sans variable", () => {
    expect(hotesDeTest({})).toEqual([]);
  });
});
