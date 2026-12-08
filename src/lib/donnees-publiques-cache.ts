import { cacheLife, cacheTag } from "next/cache";
import { getParametresPublics, getReseauxSociaux, getTarifsPublics } from "@/lib/donnees-publiques";

// Versions mises en cache (5 minutes) des lectures publiques. Les étiquettes permettront
// à l'administration (phase 2) de rafraîchir le site dès qu'un paramètre change.
const CINQ_MINUTES = { revalidate: 300 };

export async function chargerParametresPublics() {
  "use cache";
  cacheLife(CINQ_MINUTES);
  cacheTag("parametres-publics");
  return getParametresPublics();
}

export async function chargerReseauxSociaux() {
  "use cache";
  cacheLife(CINQ_MINUTES);
  cacheTag("reseaux-sociaux");
  return getReseauxSociaux();
}

export async function chargerTarifsPublics() {
  "use cache";
  cacheLife(CINQ_MINUTES);
  cacheTag("tarifs-publics");
  return getTarifsPublics();
}
