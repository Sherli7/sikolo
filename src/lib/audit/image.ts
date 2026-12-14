import { LARGEUR_MAX, SEUIL_REENCODAGE } from "./constantes";

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG = [0xff, 0xd8, 0xff];

const commencePar = (octets: Uint8Array, signature: number[]) => octets.length >= signature.length && signature.every((o, i) => octets[i] === o);

/** Format réel d'une capture, lu dans ses premiers octets (jamais d'après l'extension ou le type annoncé). */
export function typeImage(octets: Uint8Array): "png" | "jpg" | null {
  if (commencePar(octets, PNG)) return "png";
  if (commencePar(octets, JPEG)) return "jpg";
  return null;
}

/** Dimensions après réduction (1 600 px de large au plus) et nécessité de réencoder en JPEG. */
export function reduction(largeur: number, hauteur: number, taille: number): { largeur: number; hauteur: number; reencoder: boolean } {
  if (largeur > LARGEUR_MAX) {
    return { largeur: LARGEUR_MAX, hauteur: Math.round((hauteur * LARGEUR_MAX) / largeur), reencoder: true };
  }
  return { largeur, hauteur, reencoder: taille > SEUIL_REENCODAGE };
}
