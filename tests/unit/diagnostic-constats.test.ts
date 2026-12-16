import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import fr from "../../messages/fr.json";
import { etablirConstats, type Constat } from "@/lib/diagnostic/constats";
import { extraire } from "@/lib/diagnostic/extraction";
import type { Lecture } from "@/lib/diagnostic/lecture";
import type { LienVerifie } from "@/lib/diagnostic/verification";

const BASE = new URL("https://exemple.cm/");
const exemple = (nom: string) => readFileSync(new URL(`./exemples-diagnostic/${nom}.html`, import.meta.url), "utf-8");
const lecture = (corps: string, urlFinale = "https://exemple.cm/"): Lecture & { ok: true } => ({
  ok: true, urlFinale: new URL(urlFinale), statut: 200, typeContenu: "text/html", corps, octets: Buffer.byteLength(corps), dureeMs: 420, redirections: [],
});

function constatsDe(nom: string, etats: { reseaux?: LienVerifie["etat"]; internes?: LienVerifie["etat"] } = {}, urlFinale?: string): Constat[] {
  const html = exemple(nom);
  const extraits = extraire(html, BASE);
  return etablirConstats({
    urlSaisie: BASE,
    lecture: lecture(html, urlFinale),
    extraits,
    reseaux: extraits.reseaux.filter((r) => !r.vide).map((r) => ({ url: r.href, etat: etats.reseaux ?? "ok" })),
    internes: extraits.liensInternes.map((u) => ({ url: u.href, etat: etats.internes ?? "ok" })),
  });
}
const chemin = (objet: unknown, cle: string): unknown =>
  cle.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), objet);
const cles = (c: Constat[], appreciation?: Constat["appreciation"]) => c.filter((x) => !appreciation || x.appreciation === appreciation).map((x) => x.cle);

describe("etablirConstats", () => {
  it("une page complète ne donne aucune limite", () => {
    const c = constatsDe("complet");
    expect(cles(c, "limite")).toEqual([]);
    expect(cles(c, "appui")).toEqual(expect.arrayContaining(["connexion.https", "moteurs.complet", "telephone.adapte", "coordonnees.trouvees", "reseaux.valides", "liens.aucun_casse"]));
    expect(c.find((x) => x.cle === "coordonnees.trouvees")?.valeurs).toEqual({ moyens: "email,telephone,page" });
    expect(c.find((x) => x.cle === "reseaux.valides")?.valeurs).toEqual({ plateformes: "facebook,linkedin" });
  });

  it("une page lacunaire donne ses limites, avec les valeurs", () => {
    const c = constatsDe("lacunaire");
    expect(cles(c, "limite")).toEqual(
      expect.arrayContaining(["moteurs.sans_description", "langue.absente", "telephone.non_adapte", "images.sans_texte", "coordonnees.absentes", "reseaux.vides"]),
    );
    expect(c.find((x) => x.cle === "images.sans_texte")?.valeurs).toEqual({ sansTexte: 2, total: 4 });
    expect(c.find((x) => x.cle === "reseaux.vides")?.valeurs).toEqual({ plateformes: "facebook,x" });
    expect(c.find((x) => x.cle === "moteurs.titre_generique")?.appreciation).toBe("limite");
  });

  it("un réseau qui refuse le robot est « non vérifié », jamais cassé", () => {
    const c = constatsDe("complet", { reseaux: "refuse" });
    expect(c.find((x) => x.cle === "reseaux.refuses")?.appreciation).toBe("non_verifie");
    expect(cles(c)).not.toContain("reseaux.casses");
  });

  it("des liens internes cassés sont des limites, avec leurs adresses", () => {
    const c = constatsDe("complet", { internes: "casse" });
    expect(c.find((x) => x.cle === "liens.casses")).toMatchObject({ appreciation: "limite", valeurs: { n: 4, adresses: "/formations, /recherche, /actualites, /contact" } });
  });

  it("une page chargée par JavaScript ne produit pas de constat inventé", () => {
    const c = constatsDe("javascript");
    const js = c.filter((x) => x.cle === "contenu_javascript");
    expect(js.map((x) => x.aspect).sort()).toEqual(["coordonnees", "images", "liens", "reseaux"]);
    expect(js.every((x) => x.appreciation === "non_verifie")).toBe(true);
    expect(cles(c)).not.toContain("coordonnees.absentes");
  });

  it("le temps de réponse est toujours une information", () => {
    for (const nom of ["complet", "lacunaire", "javascript"]) {
      expect(constatsDe(nom).find((x) => x.cle === "temps.mesure")).toMatchObject({ appreciation: "a_noter", valeurs: { ms: 420 } });
    }
  });

  it("signale une redirection vers un autre domaine", () => {
    expect(constatsDe("complet", {}, "https://autre.cm/").find((x) => x.aspect === "domaine")).toMatchObject({
      cle: "domaine.redirige",
      appreciation: "a_noter",
      valeurs: { domaine: "autre.cm" },
    });
  });

  it("chaque constat, aspect, critère, plateforme et moyen a son texte", () => {
    const d = (fr as unknown as { diagnostic: Record<string, Record<string, string>> }).diagnostic;
    for (const nom of ["complet", "lacunaire", "javascript"]) {
      for (const etats of [{}, { reseaux: "casse" }, { reseaux: "refuse" }, { internes: "casse" }, { internes: "delai" }] as const) {
        for (const x of constatsDe(nom, etats)) {
          expect(chemin(d.constats, x.cle), x.cle).toBeTypeOf("string");
          expect(d.aspects[x.aspect], x.aspect).toBeTypeOf("string");
          expect(d.criteres[x.critere], x.critere).toBeTypeOf("string");
          expect(d.appreciations[x.appreciation]).toBeTypeOf("string");
          for (const code of String(x.valeurs?.plateformes ?? "").split(",").filter(Boolean)) expect(d.plateformes[code], code).toBeTypeOf("string");
          for (const code of String(x.valeurs?.moyens ?? "").split(",").filter(Boolean)) expect(d.moyens[code], code).toBeTypeOf("string");
        }
      }
    }
    expect(chemin(d.constats, "temps.mesure")).toContain("mesuré depuis l’Europe");
  });

  it("un texte alternatif vide compte comme une image sans description, à noter", () => {
    const c = constatsDe("lacunaire");
    expect(c.find((x) => x.cle === "images.alt_vide")).toMatchObject({ appreciation: "a_noter", valeurs: { vides: 1, total: 4, decrites: 1 } });
    expect(cles(c)).not.toContain("images.decrites");
  });

  it("une icône vide et un lien qui fonctionne vers le même réseau sont décrits comme deux liens distincts", () => {
    const html = exemple("complet").replace("</body>", '<a href="#"><i class="fab fa-linkedin"></i></a></body>');
    const extraits = extraire(html, BASE);
    const c = etablirConstats({
      urlSaisie: BASE,
      lecture: lecture(html),
      extraits,
      reseaux: extraits.reseaux.filter((r) => !r.vide).map((r) => ({ url: r.href, etat: "ok" as const })),
      internes: extraits.liensInternes.map((u) => ({ url: u.href, etat: "ok" as const })),
    });
    expect(c.find((x) => x.cle === "reseaux.vides_en_double")).toMatchObject({ appreciation: "limite", valeurs: { plateformes: "linkedin", doublons: "linkedin" } });
    expect(cles(c)).not.toContain("reseaux.vides");
    expect(fr.diagnostic.constats.reseaux.vides_en_double).toContain("{doublons}");
  });
});

