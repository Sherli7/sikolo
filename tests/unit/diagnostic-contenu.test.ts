import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { contenuDuSite } from "@/lib/diagnostic/contenu";

const exemple = (nom: string) => readFileSync(new URL(`./exemples-diagnostic/${nom}.html`, import.meta.url), "utf-8");

describe("contenuDuSite", () => {
  it("reprend description, menu, actualités et coordonnées", () => {
    const c = contenuDuSite(exemple("institution"), "Université d’exemple");
    expect(c.nom).toBe("Université d’exemple");
    expect(c.menu.length).toBeGreaterThan(2);
    expect(c.actualites.length).toBeGreaterThan(0);
    expect(c.actualites.length).toBeLessThanOrEqual(3);
    expect(c.email).toMatch(/@/);
  });

  it("coupe les textes trop longs et limite le menu à 7", () => {
    const liens = Array.from({ length: 30 }, (_, i) => `<a href="/p${i}">Rubrique ${i} 🎓 ${"Lien ".repeat(20)}</a>`).join("");
    const c = contenuDuSite(`<html><head><meta name="description" content="${"x".repeat(500)}"></head><body><nav>${liens}</nav></body></html>`, null);
    expect(c.menu).toHaveLength(7);
    expect(c.menu.every((m) => [...m].length <= 60)).toBe(true); // un émoji compte pour un caractère
    expect(c.description).toHaveLength(300);
    expect(c.description!.endsWith("…")).toBe(true);
  });

  it("prend og:description quand la description manque, et garde le texte tel quel", () => {
    const c = contenuDuSite('<html><head><title>A</title><meta property="og:description" content="&lt;b&gt;Locations&lt;/b&gt;"></head></html>', null);
    expect(c).toMatchObject({ nom: "A", description: "<b>Locations</b>", menu: [], actualites: [], email: null, telephone: null });
  });

  it("titres et dates des actualités, sans le préfixe des coordonnées", () => {
    const c = contenuDuSite(
      `<html><body><h2>Actualités</h2><article><h3>Rentrée 2026</h3><p>Publié le 02/12/2026</p></article><article><h3>Colloque</h3></article>
      <a href="mailto:info@ex.cm?subject=x">Écrire</a><a href="tel:+237600000000">Appeler</a></body></html>`,
      null,
    );
    expect(c.actualites).toEqual([{ titre: "Rentrée 2026", date: "02/12/2026" }, { titre: "Colloque", date: null }]);
    expect(c).toMatchObject({ email: "info@ex.cm", telephone: "+237600000000" });
  });
});
