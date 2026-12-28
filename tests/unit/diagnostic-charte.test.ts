import { describe, expect, it } from "vitest";
import { couleursDe, policeDe, sourcesCharte, texteLisible } from "@/lib/diagnostic/charte";

const BASE = new URL("https://ex.cm/");

describe("couleursDe", () => {
  it("theme-color donne la couleur principale ; les gris sont écartés", () => {
    expect(couleursDe([":root{--vert:#82b435} body{color:#333;background:#fff} .b{background:#144323}"], "#2E7D6B")).toEqual({
      principale: "#2e7d6b",
      secondaires: ["#82b435", "#144323"],
    });
  });

  it("lit rgb(), hsl() et #rgb, ignore les couleurs nommées et transparentes", () => {
    const c = couleursDe(["a{color:rgb(200,30,40)} b{color:rgb(200,30,40)} c{color:#0af} d{color:red} e{color:rgba(0,0,255,.2)} f{background:hsl(120, 60%, 30%)}"], null);
    expect(c.principale).toBe("#c81e28");
    expect(c.secondaires).toEqual(["#00aaff", "#1f7a1f"]);
  });

  it("un site tout en gris n'a aucune couleur relevée", () => {
    expect(couleursDe(["body{color:#222;background:#f5f5f5} a{color:#777}"], null)).toEqual({ principale: null, secondaires: [] });
  });

  it("une secondaire trop proche d'une couleur retenue est écartée", () => {
    expect(couleursDe(["a{color:#2e7d6b} b{color:#2e7d6c} c{color:#c81e28}"], "#2e7d6b").secondaires).toEqual(["#c81e28"]);
  });
});

describe("policeDe", () => {
  it("famille du body, fichier woff2 préféré", () => {
    const css = `@font-face{font-family:"Poppins";font-weight:400;src:url(/f/p.ttf) format("truetype"),url(/f/p.woff2) format("woff2")} body{font-family:"Poppins",sans-serif}`;
    expect(policeDe([css], BASE)).toEqual({ nom: "Poppins", fichier: new URL("https://ex.cm/f/p.woff2"), generique: "sans-serif" });
  });

  it("une police système n'est pas une police propre au site", () => {
    expect(policeDe(["body{font-family:Arial,Helvetica,sans-serif}"], BASE)).toEqual({ nom: null, fichier: null, generique: "sans-serif" });
  });

  it("une police à empattement sans fichier trouvé garde son nom", () => {
    expect(policeDe(["h1{font-family:'Playfair Display',serif} p{font-family:'Playfair Display',serif}"], BASE)).toEqual({
      nom: "Playfair Display",
      fichier: null,
      generique: "serif",
    });
  });

  it("une feuille Google Fonts liée est renvoyée comme fichier à résoudre", () => {
    const p = policeDe(["body{font-family:'Montserrat',sans-serif}", "@import url('https://fonts.googleapis.com/css2?family=Montserrat&display=swap');"], BASE);
    expect(p.fichier?.href).toBe("https://fonts.googleapis.com/css2?family=Montserrat&display=swap");
  });
});

describe("texteLisible", () => {
  it("choisit noir ou blanc selon le meilleur contraste", () => {
    expect(texteLisible("#144323")).toBe("#ffffff");
    expect(texteLisible("#82b435")).toBe("#000000");
    expect(texteLisible("#777777")).toBe("#000000");
    expect(texteLisible("pas une couleur")).toBeNull();
  });
});

describe("sourcesCharte", () => {
  it("trouve feuilles, logo de repli et theme-color", () => {
    const s = sourcesCharte(
      `<html><head><meta name="theme-color" content="#2e7d6b"><link rel="stylesheet" href="/a.css"><link rel="stylesheet" href="/b.css"><link rel="stylesheet" href="/c.css"><link rel="apple-touch-icon" href="/icone.png"><style>h1{color:#abcdef}</style></head><body style="color:#123456"></body></html>`,
      BASE,
    );
    expect(s.feuilles.map((u) => u.pathname)).toEqual(["/a.css", "/b.css"]);
    expect(s.logo?.pathname).toBe("/icone.png");
    expect(s.couleurTheme).toBe("#2e7d6b");
    expect(s.css).toContain("#123456");
    expect(s.css).toContain("#abcdef");
  });

  it("préfère le logo de la page à l'icône, et ignore une feuille non http", () => {
    const s = sourcesCharte(`<html><head><link rel="stylesheet" href="data:text/css,a{}"><meta property="og:image" content="/og.png"></head><body><header><img src="/img/logo.svg" alt="X"></header></body></html>`, BASE);
    expect(s.feuilles).toEqual([]);
    expect(s.logo?.pathname).toBe("/img/logo.svg");
  });
});
