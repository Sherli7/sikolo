import path from "node:path";
import { Font } from "@react-pdf/renderer";

let enregistrees = false;

/** Polices de la charte, embarquées depuis assets/polices (aucun appel réseau à la génération). */
export function enregistrerPolices(): void {
  if (enregistrees) return;
  const fichier = (nom: string) => path.join(process.cwd(), "assets", "polices", nom);
  Font.register({
    family: "Montserrat",
    fonts: [
      { src: fichier("montserrat-latin-400-normal.woff"), fontWeight: 400 },
      { src: fichier("montserrat-latin-400-italic.woff"), fontWeight: 400, fontStyle: "italic" },
      { src: fichier("montserrat-latin-600-normal.woff"), fontWeight: 600 },
    ],
  });
  Font.register({
    family: "Playfair Display",
    fonts: [
      { src: fichier("playfair-display-latin-600-normal.woff"), fontWeight: 600 },
      { src: fichier("playfair-display-latin-700-normal.woff"), fontWeight: 700 },
    ],
  });
  // Pas de césure automatique : les mots restent entiers.
  Font.registerHyphenationCallback((mot) => [mot]);
  enregistrees = true;
}
