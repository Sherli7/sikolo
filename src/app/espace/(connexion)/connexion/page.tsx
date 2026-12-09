import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { FormulaireConnexion } from "./formulaire-connexion";

export default async function PageConnexion() {
  const t = await getTranslations({ locale: LOCALE, namespace: "espace.connexion" });
  return (
    <>
      <h1 className="font-titre text-3xl font-semibold">{t("titre")}</h1>
      <p className="mt-3 mb-8">{t("intro")}</p>
      <FormulaireConnexion />
      <p className="mt-10">
        <Link href="/" className="text-bleu-fonce underline underline-offset-4">
          {t("retourSite")}
        </Link>
      </p>
    </>
  );
}
