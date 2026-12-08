export const SLUGS_POLES = ["audit", "conseil", "accompagnement", "formation", "ia-responsable"] as const;
export type SlugPole = (typeof SLUGS_POLES)[number];

export const SLUGS_FORMULES = ["diagnostic", "structuration", "accompagnement", "ia-responsable", "transformation"] as const;
export type SlugFormule = (typeof SLUGS_FORMULES)[number];

export type ParametresPublics = {
  email: string | null;
  telephone: string | null;
  adresse: string | null;
  afficherTarifs: boolean;
};

export type ReseauSocial = { plateforme: string; url: string };

export type UniteTarif = "forfait" | "jour" | "session" | "mois";

export type TarifPublic = {
  formule: SlugFormule;
  min: number | null;
  max: number | null;
  unite: UniteTarif;
  note: string | null;
};
