import { describe, expect, it } from "vitest";
import { classerRecommandations, extrait, schemaRecommandation, type Intensite } from "@/lib/audit/recommandations";
import { validerFormulaire } from "@/lib/validation/espace";

const UUID = "3f2b1c9e-8a4d-4e6f-9b1a-2c3d4e5f6a7b";

type R = { id: string; effet_attendu: Intensite; effort: Intensite; depend_direction: boolean; created_at: string };
const r = (id: string, effet_attendu: Intensite, effort: Intensite, depend_direction: boolean, jour: number): R => ({
  id,
  effet_attendu,
  effort,
  depend_direction,
  created_at: `2026-12-${String(jour).padStart(2, "0")}T10:00:00Z`,
});

describe("classerRecommandations", () => {
  it("service seul avant direction ; effet fort d'abord ; effort faible d'abord ; ex aequo par ancienneté", () => {
    const liste = [
      r("faible-faible", "faible", "faible", false, 1),
      r("dir-fort-fort", "fort", "fort", true, 2),
      r("fort-moyen", "fort", "moyen", false, 3),
      r("fort-faible-recente", "fort", "faible", false, 6),
      r("moyen-faible", "moyen", "faible", false, 4),
      r("fort-faible-ancienne", "fort", "faible", false, 5),
      r("dir-moyen-faible", "moyen", "faible", true, 1),
      r("dir-fort-faible", "fort", "faible", true, 7),
    ];
    const { seul, direction } = classerRecommandations(liste);
    expect(seul.map((x) => x.id)).toEqual(["fort-faible-ancienne", "fort-faible-recente", "fort-moyen", "moyen-faible", "faible-faible"]);
    expect(direction.map((x) => x.id)).toEqual(["dir-fort-faible", "dir-fort-fort", "dir-moyen-faible"]);
  });

  it("ex aequo : compare les instants (pas le texte des dates), puis l'identifiant", () => {
    const base = r("x", "fort", "faible", false, 1);
    const liste = [
      { ...base, id: "plus-tard", created_at: "2026-12-01T10:00:00.5+00:00" },
      { ...base, id: "plus-tot", created_at: "2026-12-01T10:00:00Z" },
      { ...base, id: "b-meme-instant", created_at: "2026-12-02T10:00:00Z" },
      { ...base, id: "a-meme-instant", created_at: "2026-12-02T10:00:00+00:00" },
    ];
    expect(classerRecommandations(liste).seul.map((x) => x.id)).toEqual(["plus-tot", "plus-tard", "a-meme-instant", "b-meme-instant"]);
  });

  it("ex aequo dans la même milliseconde : départage à la microseconde, comme la base", () => {
    const base = r("x", "fort", "faible", false, 1);
    const liste = [
      { ...base, id: "a-plus-tard", created_at: "2026-12-01T10:00:00.123456+00:00" },
      { ...base, id: "b-plus-tot", created_at: "2026-12-01T10:00:00.123455+00:00" },
      { ...base, id: "c-sans-micro", created_at: "2026-12-01T10:00:00.123+00:00" },
    ];
    expect(classerRecommandations(liste).seul.map((x) => x.id)).toEqual(["c-sans-micro", "b-plus-tot", "a-plus-tard"]);
  });

  it("renvoie toujours les deux groupes, même vides, sans modifier la liste reçue", () => {
    expect(classerRecommandations([])).toEqual({ seul: [], direction: [] });
    const liste = [r("b", "faible", "fort", false, 2), r("a", "fort", "faible", false, 1)];
    classerRecommandations(liste);
    expect(liste.map((x) => x.id)).toEqual(["b", "a"]);
  });
});

describe("schemaRecommandation", () => {
  const valide = { intitule: "Rédiger un plan de publication", description: "", effet_attendu: "fort", effort: "moyen", observations: [] as string[] };
  const erreurs = (extra: Record<string, unknown>) => {
    const res = validerFormulaire(schemaRecommandation, { ...valide, ...extra });
    return res.succes ? {} : res.erreurs;
  };

  it("accepte une recommandation sans observation ; depend_direction absent ⇒ false, « on » ⇒ true", () => {
    const sans = validerFormulaire(schemaRecommandation, valide);
    expect(sans.succes && sans.donnees).toMatchObject({ depend_direction: false, observations: [] });
    const avec = validerFormulaire(schemaRecommandation, { ...valide, depend_direction: "on", observations: [UUID] });
    expect(avec.succes && avec.donnees).toMatchObject({ depend_direction: true, observations: [UUID] });
  });

  it("refuse un intitulé trop court ou trop long, une description trop longue, un effet inconnu, une observation invalide", () => {
    expect(erreurs({ intitule: "x" }).intitule).toBe("intitule");
    expect(erreurs({ intitule: "x".repeat(201) }).intitule).toBe("intitule");
    expect(erreurs({ description: "x".repeat(4001) }).description).toBe("description");
    expect(erreurs({ effet_attendu: "enorme" }).effet_attendu).toBe("effet_attendu");
    expect(erreurs({ effort: "" }).effort).toBe("effort");
    expect(erreurs({ observations: ["pas-un-uuid"] }).observations).toBe("observations");
  });
});

describe("extrait", () => {
  it("laisse un texte court tel quel", () => {
    expect(extrait("Dernière actualité le 10 août.")).toBe("Dernière actualité le 10 août.");
  });

  it("coupe un texte long à une frontière de mot et ajoute des points de suspension", () => {
    const texte = "Le site affiche une actualité datée du dix août et aucune autre depuis, ".repeat(5).trim();
    const court = extrait(texte);
    expect(court.length).toBeLessThanOrEqual(121);
    expect(court.endsWith("…")).toBe(true);
    const sansPoints = court.slice(0, -1);
    expect(texte.startsWith(sansPoints)).toBe(true);
    expect(texte.charAt(sansPoints.length)).toBe(" ");
  });
});
