"use client";

import { useTranslations } from "next-intl";

/** Message d'un refus sur un compte : propre à la page Utilisateurs, sinon refus général de l'espace, sinon « serveur ». */
export function useMessageCompte(): (code: string | undefined) => string {
  const t = useTranslations("espace.utilisateurs.messages");
  const refus = useTranslations("espace.refus");
  return (code) => {
    if (code && t.has(code)) return t(code);
    if (code && refus.has(code)) return refus(code);
    return t("serveur");
  };
}
