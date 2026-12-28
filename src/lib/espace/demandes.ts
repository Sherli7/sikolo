export const STATUTS_DEMANDE = ["nouvelle", "en_qualification", "convertie", "sans_suite"] as const;
export type StatutDemande = (typeof STATUTS_DEMANDE)[number];

/** Durée de conservation d'une demande sans suite (cadrage, décision 6). La base applique la même durée chaque nuit (supprimer_demandes_echues). */
export const MOIS_DE_CONSERVATION = 12;

// Miroir du déclencheur SQL demandes_transition. « convertie » ne s'obtient que par la conversion.
const TRANSITIONS: Record<StatutDemande, StatutDemande[]> = {
  nouvelle: ["en_qualification", "sans_suite"],
  en_qualification: ["sans_suite"],
  sans_suite: ["en_qualification"],
  convertie: [],
};

export function transitionsPermises(statut: StatutDemande): StatutDemande[] {
  return TRANSITIONS[statut];
}

/** Vrai si la demande est sans suite depuis plus de 12 mois calendaires : l'administrateur peut la supprimer. */
export function estAPurger(d: { statut: StatutDemande; statutLe: Date }, maintenant: Date): boolean {
  if (d.statut !== "sans_suite") return false;
  const limite = new Date(maintenant);
  limite.setMonth(limite.getMonth() - MOIS_DE_CONSERVATION);
  return d.statutLe.getTime() <= limite.getTime();
}
