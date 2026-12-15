import type { RoleEquipe } from "./session";

/** `prefixes` : chemins qui rendent le lien courant (par défaut, `href` et ses sous-pages ; `/espace` seul pour la racine). */
export type LienNavigation = { href: string; cle: string; prefixes?: string[] };

export type LienEspace = LienNavigation & { roles: RoleEquipe[] };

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

/** Navigation de l'espace client ; `cle` dans client.navigation. */
export const LIENS_CLIENT: LienNavigation[] = [
  { href: "/espace/client", cle: "missions", prefixes: ["/espace/client/missions"] },
  { href: "/espace/client/mon-compte", cle: "monCompte" },
];

export function lienActif(lien: LienNavigation, chemin: string): boolean {
  if (chemin === lien.href) return true;
  if (lien.prefixes) return lien.prefixes.some((p) => chemin.startsWith(p));
  return lien.href !== "/espace" && chemin.startsWith(lien.href);
}
