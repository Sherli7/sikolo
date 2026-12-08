import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { exigerMembre } from "@/lib/espace/session";

export default async function TableauDeBord() {
  const membre = await exigerMembre();
  const t = await getTranslations({ locale: LOCALE, namespace: "espace.tableauDeBord" });
  return <h1 className="font-titre text-3xl font-semibold">{t("salutation", { nom: membre.nom })}</h1>;
}
