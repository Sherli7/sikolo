export const PAGES_PUBLIQUES = [
  { href: "/", cle: "accueil" },
  { href: "/agence", cle: "agence" },
  { href: "/poles", cle: "poles" },
  { href: "/methode", cle: "methode" },
  { href: "/formules", cle: "formules" },
  { href: "/contact", cle: "contact" },
] as const;

export type ClePagePublique = (typeof PAGES_PUBLIQUES)[number]["cle"];
