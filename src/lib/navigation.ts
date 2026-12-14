export const PAGES_PUBLIQUES = [
  { href: "/", cle: "accueil" },
  { href: "/agence", cle: "agence" },
  { href: "/poles", cle: "poles" },
  { href: "/methode", cle: "methode" },
  { href: "/formules", cle: "formules" },
  { href: "/contact", cle: "contact" },
] as const;

/** Pages publiques hors du menu principal (présentes dans le plan du site). */
export const PAGES_HORS_MENU = [{ href: "/diagnostic-express", cle: "diagnosticExpress" }] as const;

export type ClePagePublique = (typeof PAGES_PUBLIQUES)[number]["cle"];
