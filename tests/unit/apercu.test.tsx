import { NextIntlClientProvider } from "next-intl";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Apercu } from "@/app/(public)/diagnostic-express/apercu";
import type { ResultatDiagnostic } from "@/lib/diagnostic/diagnostiquer";
import messages from "../../messages/fr.json";

type Ok = ResultatDiagnostic & { statut: "ok" };

const base: Ok = {
  statut: "ok",
  adresse: "https://locavite.cm/",
  analyseLe: "2026-12-28T10:00:00.000Z",
  type: "plateforme",
  constats: [],
  projection: [
    { zone: "ou_suis_je", cle: "nom", marquage: "present" },
    { zone: "ou_suis_je", cle: "logo", marquage: "present" },
    { zone: "offre", cle: "annonces", marquage: "present", extrait: "Toutes les annonces" },
    { zone: "nouveautes", cle: "actualites", marquage: "present" },
    { zone: "nouveautes", cle: "date_recente", marquage: "a_ameliorer", valeurs: { date: "02/03/2026" } },
    { zone: "chemins", cle: "contact_acces", marquage: "a_ameliorer" },
    { zone: "ouverture", cle: "aide", marquage: "non_releve" },
  ],
  contenu: {
    nom: "LocaVite",
    description: "Des logements vérifiés partout au Cameroun.",
    menu: ["Comment ça marche", "Toutes les annonces"],
    actualites: [{ titre: "Ouverture à Douala", date: "02/03/2026" }],
    email: "bonjour@locavite.cm",
    telephone: null,
  },
  charte: {
    principale: "#2e7d6b",
    secondaires: ["#c81e28"],
    police: { nom: "Poppins", dataUrl: "data:font/woff2;base64,YWI=", generique: "sans-serif" },
    logo: "data:image/png;base64,iVBORw0KGgo=",
  },
};

const rendre = (r: Ok) =>
  renderToStaticMarkup(
    <NextIntlClientProvider locale="fr" messages={messages}>
      <Apercu resultat={r} />
    </NextIntlClientProvider>,
  );

describe("Apercu", () => {
  it("montre les textes du site, les marquages et « à ajouter »", () => {
    const html = rendre(base);
    expect(html).toContain("Aperçu de votre page d’accueil, bien présentée");
    for (const texte of ["LocaVite", "Des logements vérifiés", "Comment ça marche", "Toutes les annonces", "Ouverture à Douala", "bonjour@locavite.cm"]) {
      expect(html).toContain(texte);
    }
    expect(html).toContain("Présent");
    expect(html).toContain("Date la plus récente repérée : 02/03/2026");
    expect(html).toContain("Aide et questions fréquentes");
    expect(html).toContain("à ajouter");
    expect(html).toContain("#2e7d6b");
    expect(html).toContain('src="data:image/png;base64,iVBORw0KGgo="');
  });

  it("un nom de police hostile n'entre jamais dans le CSS", () => {
    const html = rendre({ ...base, charte: { ...base.charte, police: { nom: 'X"}</style><script>alert(1)</script>', dataUrl: "data:font/woff2;base64,YWI=", generique: "sans-serif" } } });
    expect(html).not.toContain("<script>");
    expect(html).toContain("font-family:sikolo-apercu");
    expect(html).toContain("@font-face{font-family:sikolo-apercu;src:url(data:font/woff2;base64,YWI=)}");
  });

  it("une police ou un logo qui ne sont pas des data: valides sont écartés", () => {
    const html = rendre({
      ...base,
      charte: { ...base.charte, police: { nom: "Poppins", dataUrl: "data:font/woff2;base64,YWI=)}body{x:y", generique: "serif" }, logo: "https://pisteur.example/x.png" },
    });
    expect(html).not.toContain("@font-face");
    expect(html).not.toContain("pisteur.example");
    expect(html).toMatch(/font-family:serif/);
  });

  it("une couleur principale invalide n'est jamais un fond de texte", () => {
    const html = rendre({ ...base, charte: { ...base.charte, principale: "red;background:url(x)", secondaires: ["#zzzzzz"] } });
    expect(html).not.toContain("url(x)");
    expect(html).not.toContain("#zzzzzz");
    expect(html).toContain("background-color:#1f3a5f");
  });

  it("une couleur lisible en noir garde un texte noir", () => {
    const html = rendre({ ...base, charte: { ...base.charte, principale: "#82b435" } });
    expect(html).toMatch(/background-color:#82b435;color:#000000/);
  });

  it("sans couleurs relevées, l'aperçu prend le bleu SIKOLO et écrit « Non relevées »", () => {
    const html = rendre({ ...base, charte: { principale: null, secondaires: [], police: { nom: null, dataUrl: null, generique: "sans-serif" }, logo: null } });
    expect(html).toContain("background-color:#1f3a5f;color:#ffffff");
    expect(html).toContain("Non relevées");
    expect(html).toContain("Non relevée");
    expect(html).toContain("Non relevé");
  });

  it("une police relevée sans fichier est annoncée comme remplacée", () => {
    const html = rendre({ ...base, charte: { ...base.charte, police: { nom: "Poppins", dataUrl: null, generique: "sans-serif" } } });
    expect(html).toContain("Poppins, affichée avec une police proche");
  });
});
