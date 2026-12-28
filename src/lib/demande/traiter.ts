import { CHAMPS_DEMANDE, validerDemande, type ChampDemande, type Demande } from "@/lib/validation/demande";

/** En dessous de ce délai entre affichage et envoi, l'envoi est attribué à un robot. */
export const DELAI_MINIMAL_MS = 3000;

export type EtatFormulaire = {
  statut: "initial" | "succes" | "erreur";
  /** Champ → clé du message dans `contact.erreurs`. */
  erreurs?: Partial<Record<ChampDemande, string>>;
  /** Clé du message général dans `contact` (ex. « serveur » → `erreurServeur`). */
  message?: "champs" | "serveur" | "limite";
  /** Saisie renvoyée pour la réafficher après une erreur. */
  valeurs?: Partial<Record<ChampDemande, string>>;
};

export const ETAT_INITIAL: EtatFormulaire = { statut: "initial" };

/** `limite` : trop d'envois récents, rien n'a été enregistré. */
export type Inserer = (demande: Demande) => Promise<{ ok: boolean; limite?: boolean }>;

function lireChamps(formData: FormData) {
  const valeurs: Partial<Record<ChampDemande, string>> = {};
  for (const champ of CHAMPS_DEMANDE) {
    const v = formData.get(champ);
    if (typeof v === "string") valeurs[champ] = v;
  }
  return valeurs;
}

function champPiegeRempli(formData: FormData): boolean {
  const piege = formData.get("site_web");
  return typeof piege === "string" && piege.trim() !== "";
}

function envoiTropRapide(formData: FormData): boolean {
  const brut = formData.get("duree");
  // Durée absente ou illisible (navigateur sans JavaScript) : on ne bloque pas une personne réelle.
  if (typeof brut !== "string" || brut.trim() === "") return false;
  const duree = Number(brut);
  return Number.isFinite(duree) && duree < DELAI_MINIMAL_MS;
}

export async function traiterDemande(formData: FormData, { inserer }: { inserer: Inserer }): Promise<EtatFormulaire> {
  // Aux robots, on répond comme à une personne : rien ne leur indique qu'ils ont été repérés.
  if (champPiegeRempli(formData)) return { statut: "succes" };

  // La validation passe avant le filtre de délai : une personne pressée qui envoie un
  // formulaire incomplet doit voir ses erreurs, pas un faux accusé de réception.
  const valeurs = lireChamps(formData);
  const resultat = validerDemande(valeurs);
  if (!resultat.succes) return { statut: "erreur", erreurs: resultat.erreurs, message: "champs", valeurs };

  if (envoiTropRapide(formData)) return { statut: "succes" };

  try {
    const { ok, limite } = await inserer(resultat.donnees);
    if (limite) return { statut: "erreur", message: "limite", valeurs };
    if (!ok) return { statut: "erreur", message: "serveur", valeurs };
  } catch {
    return { statut: "erreur", message: "serveur", valeurs };
  }
  return { statut: "succes" };
}
