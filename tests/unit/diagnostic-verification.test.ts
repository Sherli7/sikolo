import { describe, expect, it } from "vitest";
import type { Lecture } from "@/lib/diagnostic/lecture";
import { etatDeLecture, verifierLiens } from "@/lib/diagnostic/verification";

const reussie = (statut: number, urlFinale = "https://exemple.cm/"): Lecture => ({
  ok: true, urlFinale: new URL(urlFinale), statut, typeContenu: "text/html", corps: "", octets: 0, dureeMs: 10, redirections: [],
});

describe("etatDeLecture", () => {
  it.each([
    [reussie(200), "ok"],
    [reussie(301), "ok"],
    [reussie(404), "casse"],
    [reussie(410), "casse"],
    [{ ok: false, raison: "dns" } as Lecture, "casse"],
    [{ ok: false, raison: "dns_delai" } as Lecture, "delai"],
    [reussie(401), "refuse"],
    [reussie(403), "refuse"],
    [reussie(429), "refuse"],
    [reussie(999), "refuse"],
    [reussie(200, "https://www.linkedin.com/authwall?trk=x"), "refuse"],
    [reussie(200, "https://www.instagram.com/accounts/login/"), "refuse"],
    [reussie(200, "https://www.facebook.com/login/?next=x"), "refuse"],
    [{ ok: false, raison: "interdite" } as Lecture, "refuse"],
    [{ ok: false, raison: "delai" } as Lecture, "delai"],
    [{ ok: false, raison: "connexion" } as Lecture, "delai"],
    [reussie(503), "delai"],
  ] as const)("%# → %s", (lecture, etat) => {
    expect(etatDeLecture(lecture)).toBe(etat);
  });
});

describe("verifierLiens", () => {
  it("essaie HEAD, puis GET si HEAD est refusé (405)", async () => {
    const appels: string[] = [];
    const r = await verifierLiens(["https://exemple.cm/a"], async (_u, methode) => {
      appels.push(methode);
      return reussie(methode === "HEAD" ? 405 : 200);
    });
    expect(appels).toEqual(["HEAD", "GET"]);
    expect(r).toEqual([{ url: "https://exemple.cm/a", etat: "ok" }]);
  });

  it("vérifie 20 liens au plus, sans doublon, dans l'ordre reçu", async () => {
    const urls = [...Array.from({ length: 25 }, (_, i) => `https://exemple.cm/p${i}`), "https://exemple.cm/p0"];
    const r = await verifierLiens(urls, async () => reussie(200));
    expect(r).toHaveLength(20);
    expect(r[0].url).toBe("https://exemple.cm/p0");
    expect(r[19].url).toBe("https://exemple.cm/p19");
  });

  it("jamais plus de 3 requêtes simultanées vers un même domaine", async () => {
    let enCours = 0;
    let pic = 0;
    const urls = Array.from({ length: 10 }, (_, i) => `https://exemple.cm/p${i}`);
    await verifierLiens(urls, async () => {
      enCours++;
      pic = Math.max(pic, enCours);
      await new Promise((ok) => setTimeout(ok, 10));
      enCours--;
      return reussie(200);
    });
    expect(pic).toBe(3);
  });

  it("une adresse illisible compte comme cassée", async () => {
    expect(await verifierLiens(["http://"], async () => reussie(200))).toEqual([{ url: "http://", etat: "casse" }]);
  });
});
