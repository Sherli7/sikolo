import { QUALITE_JPEG } from "./constantes";
import { reduction } from "./image";

/**
 * Dans le navigateur : ramène une capture à 1 600 px de large et la réencode en JPEG si elle est lourde.
 * Un fichier illisible comme image est renvoyé tel quel : le serveur le refusera avec un message clair.
 */
export async function reduireImage(fichier: File): Promise<File> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(fichier);
  } catch {
    return fichier;
  }
  const cible = reduction(image.width, image.height, fichier.size);
  if (!cible.reencoder) {
    image.close();
    return fichier;
  }
  const canvas = document.createElement("canvas");
  canvas.width = cible.largeur;
  canvas.height = cible.hauteur;
  const contexte = canvas.getContext("2d");
  if (!contexte) {
    image.close();
    return fichier;
  }
  // Fond blanc : le JPEG n'a pas de transparence.
  contexte.fillStyle = "#ffffff";
  contexte.fillRect(0, 0, cible.largeur, cible.hauteur);
  contexte.drawImage(image, 0, 0, cible.largeur, cible.hauteur);
  image.close();
  const blob = await new Promise<Blob | null>((resoudre) => canvas.toBlob(resoudre, "image/jpeg", QUALITE_JPEG));
  if (!blob) return fichier;
  const nom = fichier.name.replace(/\.[^.]*$/, "") || "capture";
  return new File([blob], `${nom}.jpg`, { type: "image/jpeg" });
}
