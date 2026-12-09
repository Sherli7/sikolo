import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { exigerAdmin } from "@/lib/espace/session";
import { FormulaireInstitution } from "../formulaires";

export default async function NouvelleInstitution() {
  await exigerAdmin();
  const t = await getTranslations({ locale: LOCALE, namespace: "espace.institutions" });
  return (
    <>
      <p>
        <Link href="/espace/institutions" className="font-semibold text-bleu-fonce underline">
          {t("retour")}
        </Link>
      </p>
      <h1 className="mt-4 font-titre text-3xl font-semibold">{t("creationTitre")}</h1>
      <p className="mt-3">{t("creationIntro")}</p>
      <div className="mt-6 max-w-3xl rounded-lg border border-border bg-white p-5">
        <FormulaireInstitution />
      </div>
    </>
  );
}
