import type { RoleEquipe } from "./session";

export type LienEspace = { href: string; cle: string; roles: RoleEquipe[] };

/** Entrées de la navigation de l'espace ; `cle` dans espace.navigation. */
export const LIENS_ESPACE: LienEspace[] = [
  { href: "/espace", cle: "tableauDeBord", roles: ["admin", "consultant"] },
  { href: "/espace/demandes", cle: "demandes", roles: ["admin", "consultant"] },
  { href: "/espace/institutions", cle: "institutions", roles: ["admin", "consultant"] },
  { href: "/espace/missions", cle: "missions", roles: ["admin", "consultant"] },
  { href: "/espace/utilisateurs", cle: "utilisateurs", roles: ["admin"] },
  { href: "/espace/parametres", cle: "parametres", roles: ["admin"] },
  { href: "/espace/mon-compte", cle: "monCompte", roles: ["admin", "consultant"] },
];

export function liensPour(role: RoleEquipe): LienEspace[] {
  return LIENS_ESPACE.filter((l) => l.roles.includes(role));
}
