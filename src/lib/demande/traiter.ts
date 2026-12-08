import { CHAMPS_DEMANDE, validerDemande, type ChampDemande, type Demande } from "@/lib/validation/demande";

/** En dessous de ce délai entre affichage et envoi, l'envoi est attribué à un robot. */
export const DELAI_MINIMAL_MS = 3000;

export type EtatFormulaire = {
  statut: "initial" | "succes" | "erreur";
  /** Champ → clé du message dans `contact.erreurs`. */
  erreurs?: Partial<Record<ChampDemande, string>>;
  /** Clé du message général dans `contact` (ex. « serveur » → `erreurServeur`). */
  message?: "champs" | "serveur";
  /** Saisie renvoyée pour la réafficher après une erreur. */
  valeurs?: Partial<Record<ChampDemande, string>>;
};

export const ETAT_INITIAL: EtatFormulaire = { statut: "initial" };

export type Inserer = (demande: Demande) => Promise<{ ok: boolean }>;

function lireChamps(formData: FormData) {
  const valeurs: Partial<Record<ChampDemande, string>> = {};
  for (const champ of CHAMPS_DEMANDE) {
    const v = formData.get(champ);
    if (typeof v === "string") valeurs[champ] = v;
  }
  return valeurs;
}

function ressembleAUnRobot(formData: FormData): boolean {
  const piege = formData.get("site_web");
  if (typeof piege === "string" && piege.trim() !== "") return true;
  const duree = Number(formData.get("duree"));
  // Durée absente ou illisible (navigateur sans JavaScript) : on ne bloque pas une personne réelle.
  const dureeConnue = formData.get("duree") !== "" && Number.isFinite(duree);
  return dureeConnue && duree < DELAI_MINIMAL_MS;
}

export async function traiterDemande(formData: FormData, { inserer }: { inserer: Inserer }): Promise<EtatFormulaire> {
  // Aux robots, on répond comme à une personne : rien ne leur indique qu'ils ont été repérés.
  if (ressembleAUnRobot(formData)) return { statut: "succes" };

  const valeurs = lireChamps(formData);
  const resultat = validerDemande(valeurs);
  if (!resultat.succes) return { statut: "erreur", erreurs: resultat.erreurs, message: "champs", valeurs };

  try {
    const { ok } = await inserer(resultat.donnees);
    if (!ok) return { statut: "erreur", message: "serveur", valeurs };
  } catch {
    return { statut: "erreur", message: "serveur", valeurs };
  }
  return { statut: "succes" };
}
