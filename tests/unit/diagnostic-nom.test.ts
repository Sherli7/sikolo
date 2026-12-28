import { describe, expect, it } from "vitest";
import { constatNom, releverNoms } from "@/lib/diagnostic/nom";

const page = ({ titre = "", tete = "", corps = "" }) => `<html><head><title>${titre}</title>${tete}</head><body>${corps}</body></html>`;
const juger = (html: string) => constatNom(releverNoms(html));

describe("releverNoms", () => {
  it("relève le titre, le nom du site, le logo et le pied de page, sans le décor", () => {
    const html = page({
      titre: "Accueil | Institut supérieur du Sahel",
      tete: '<meta property="og:site_name" content="Institut supérieur du Sahel (ISS)">',
      corps: '<header><img src="/logo.png" alt="Logo de l’Institut supérieur du Sahel"></header><footer>© 2026 Institut supérieur du Sahel. Tous droits réservés.</footer>',
    });
    expect(releverNoms(html)).toEqual([
      { source: "titre", texte: "Institut supérieur du Sahel", sigle: false },
      { source: "site", texte: "Institut supérieur du Sahel", sigle: false },
      { source: "site", texte: "ISS", sigle: true },
      { source: "logo", texte: "Institut supérieur du Sahel", sigle: false },
      { source: "pied", texte: "Institut supérieur du Sahel", sigle: false },
    ]);
  });

  it("ignore les slogans et les mots sans institution", () => {
    expect(releverNoms(page({ titre: "Vos talents nourrissent notre ambition - Accueil" }))).toEqual([]);
  });
});

describe("constatNom", () => {
  it("un même nom à plusieurs endroits est un appui", () => {
    const html = page({ titre: "Institut supérieur du Sahel – Site officiel", corps: "<footer>Copyright 2020-2026 Institut Supérieur du Sahel</footer>" });
    expect(juger(html)).toEqual({ aspect: "nom", cle: "nom.coherent", appreciation: "appui", critere: "coherence", valeurs: { nom: "Institut supérieur du Sahel", sources: "titre,pied" } });
  });

  it("des noms complets différents sont à noter, avec chaque écriture", () => {
    const html = page({ titre: "Université du Littoral", corps: '<header><img class="logo" src="/l.png" alt="École normale du Littoral"></header>' });
    expect(juger(html)).toMatchObject({ cle: "nom.variantes", appreciation: "a_noter", valeurs: { noms: "Université du Littoral|École normale du Littoral" } });
  });

  it("un nom qui en contient un autre n'est pas une variante", () => {
    const html = page({ titre: "Université du Littoral", corps: "<footer>© Université du Littoral officiel</footer>" });
    expect(juger(html)).toMatchObject({ cle: "nom.coherent" });
  });

  it("un sigle seul est une limite", () => {
    expect(juger(page({ titre: "ENSET | Accueil" }))).toMatchObject({ cle: "nom.sigle_seul", appreciation: "limite", valeurs: { sigle: "ENSET" } });
  });

  it("un sigle écrit de deux façons est à noter", () => {
    const html = page({ titre: "Université de l’Est (UdE)", corps: "<footer>© U.D.E</footer>" });
    expect(juger(html)).toMatchObject({ cle: "nom.sigles_differents", appreciation: "a_noter", valeurs: { noms: "UdE|U.D.E" } });
  });

  it("un nom relevé à un seul endroit est à noter ; rien de relevé est non vérifié", () => {
    expect(juger(page({ titre: "Lycée technique de Garoua" }))).toMatchObject({ cle: "nom.une_source", appreciation: "a_noter", valeurs: { nom: "Lycée technique de Garoua", source: "titre" } });
    expect(juger(page({ titre: "Bienvenue" }))).toEqual({ aspect: "nom", cle: "nom.non_releve", appreciation: "non_verifie", critere: "coherence" });
  });

  it("un nom en capitales repris par deux sources (titre et logo) est le nom de l'institution", () => {
    const html = page({
      titre: "GPE CAMEROUN – Ensemble, réinventons la formation",
      corps: '<header><img src="/logo.png" alt="GPE CAMEROUN"></header>',
    });
    expect(juger(html)).toMatchObject({ cle: "nom.coherent", appreciation: "appui", valeurs: { nom: "GPE CAMEROUN", sources: "titre,logo" } });
  });

  it("« Accueil » dans le titre et sur le logo n'est pas un nom", () => {
    const html = page({ titre: "Accueil | Université Cheikh Anta Diop de Dakar", corps: '<header><img src="/logo.jpg" alt="Accueil"></header>' });
    expect(juger(html)).toMatchObject({ cle: "nom.une_source", valeurs: { nom: "Université Cheikh Anta Diop de Dakar" } });
  });

  it("une devise qui cite le mot « université » n'est pas un nom", () => {
    for (const devise of ["Le trésor de la société c&#039;est son université", "Votre université au cœur de l’Afrique", "Une université tournée vers l’avenir"]) {
      expect(juger(page({ titre: `Université de Dschang &#8211; ${devise}` })), devise).toMatchObject({ cle: "nom.une_source", valeurs: { nom: "Université de Dschang" } });
    }
    expect(juger(page({ titre: "Université de l’Est" }))).toMatchObject({ valeurs: { nom: "Université de l’Est" } });
  });

  it("une phrase en capitales vue une seule fois n'est pas prise pour un nom", () => {
    expect(juger(page({ titre: "BIENVENUE SUR NOTRE SITE" }))).toMatchObject({ cle: "nom.non_releve" });
  });
});
