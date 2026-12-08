import { getRequestConfig } from "next-intl/server";

// Un seul locale pour l'instant. Le passage au bilinguisme ajoutera messages/en.json
// et un routage par langue, sans toucher aux pages.
export const LOCALE = "fr";

export default getRequestConfig(async () => ({
  locale: LOCALE,
  timeZone: "Africa/Douala",
  messages: (await import("../../messages/fr.json")).default,
}));
