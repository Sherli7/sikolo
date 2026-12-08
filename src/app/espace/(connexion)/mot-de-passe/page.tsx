import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { FormulaireMotDePasse } from "./formulaire-mot-de-passe";

export default async function PageMotDePasse() {
  const t = await getTranslations({ locale: LOCALE, namespace: "espace.motDePasse" });
  return (
    <>
      <h1 className="mb-8 font-titre text-3xl font-semibold">{t("titre")}</h1>
      <FormulaireMotDePasse />
    </>
  );
}
