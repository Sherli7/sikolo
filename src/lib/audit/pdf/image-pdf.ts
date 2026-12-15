import sharp from "sharp";
import type { ImageRapport } from "./document-rapport";

/** Largeur et hauteur maximales d'une figure dans le PDF (pixels), et qualité JPEG. */
const LARGEUR = 1200;
const HAUTEUR = 1600;
const QUALITE = 72;

/**
 * Capture prête pour le PDF : orientée, réduite (sans agrandissement), aplatie sur fond blanc et recompressée en JPEG.
 * Garde le PDF léger même avec 20 figures (connexions lentes, plafond de réponse de l'hébergeur).
 */
export async function preparerImagePdf(octets: Buffer): Promise<ImageRapport> {
  const data = await sharp(octets)
    .rotate()
    .resize({ width: LARGEUR, height: HAUTEUR, fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#ffffff" })
    .jpeg({ quality: QUALITE, mozjpeg: true })
    .toBuffer();
  return { data, format: "jpg" };
}
