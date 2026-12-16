import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { extraire } from "@/lib/diagnostic/extraction";

const exemple = (nom: string) => readFileSync(new URL(`./exemples-diagnostic/${nom}.html`, import.meta.url), "utf-8");
const BASE = new URL("https://exemple.cm/");

describe("extraire", () => {
  it("relève tout sur une page complète", () => {
    const e = extraire(exemple("complet"), BASE);
    expect(e.titre).toBe("Institut supérieur d'exemple");
    expect(e.description).toContain("Formations, recherche");
    expect(e.langue).toBe("fr");
    expect(e.versionsLinguistiques).toBe(2);
    expect(e.viewport).toBe(true);
    expect(e.images).toEqual({ total: 3, sansTexte: 0, vides: 0 });
    expect(e.contact).toEqual({ email: true, telephone: true, page: true });
    expect(e.reseaux).toEqual([
      { plateforme: "facebook", href: "https://www.facebook.com/exemple", vide: false },
      { plateforme: "linkedin", href: "https://www.linkedin.com/school/exemple/", vide: false },
    ]);
    expect(e.liensInternes.map((u) => u.pathname)).toEqual(["/formations", "/recherche", "/actualites", "/contact"]);
    expect(e.texteVisible).toBeGreaterThan(200);
  });

  it("relève les manques d'une page lacunaire", () => {
    const e = extraire(exemple("lacunaire"), BASE);
    expect(e.titre).toBe("Accueil");
    expect(e.description).toBeNull();
    expect(e.langue).toBeNull();
    expect(e.versionsLinguistiques).toBe(0);
    expect(e.viewport).toBe(false);
    expect(e.images).toEqual({ total: 4, sansTexte: 2, vides: 1 });
    expect(e.contact).toEqual({ email: false, telephone: false, page: false });
    expect(e.reseaux).toEqual([
      { plateforme: "facebook", href: "#", vide: true },
      { plateforme: "x", href: "javascript:void(0)", vide: true },
    ]);
    expect(e.liensInternes.map((u) => u.pathname)).toEqual(["/absente", "/filieres"]);
  });

  it("voit qu'une page dépend de JavaScript", () => {
    const e = extraire(exemple("javascript"), BASE);
    expect(e.texteVisible).toBeLessThan(200);
    expect(e.titre).toBe("Portail");
  });

  it("limite les liens internes à 10", () => {
    const liens = Array.from({ length: 15 }, (_, i) => `<a href="/p${i}">p${i}</a>`).join("");
    expect(extraire(`<html><body>${liens}</body></html>`, BASE).liensInternes).toHaveLength(10);
  });
});
