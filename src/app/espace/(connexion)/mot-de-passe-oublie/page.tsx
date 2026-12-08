import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { FormulaireOubli } from "./formulaire-oubli";

export default async function PageMotDePasseOublie() {
  const t = await getTranslations({ locale: LOCALE, namespace: "espace.oubli" });
  return (
    <>
      <h1 className="font-titre text-3xl font-semibold">{t("titre")}</h1>
      <p className="mt-3 mb-8">{t("intro")}</p>
      <FormulaireOubli />
      <p className="mt-10">
        <Link href="/espace/connexion" className="text-bleu-fonce underline underline-offset-4">
          {t("retourConnexion")}
        </Link>
      </p>
    </>
  );
}
