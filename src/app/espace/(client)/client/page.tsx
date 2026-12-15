import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { exigerClient } from "@/lib/espace/session";

export default async function PageAccueilClient() {
  await exigerClient();
  const t = await getTranslations({ locale: LOCALE, namespace: "client.accueil" });
  return <h1 className="font-titre text-3xl font-semibold">{t("titre")}</h1>;
}
