import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { EnTetePage } from "@/components/site/en-tete-page";
import { LOCALE } from "@/i18n/request";
import { FormulaireDiagnostic } from "./formulaire-diagnostic";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "diagnostic.page.meta" });
  return { title: t("titre"), description: t("description") };
}

export default async function PageDiagnosticExpress() {
  const t = await getTranslations({ locale: LOCALE, namespace: "diagnostic.page" });
  return (
    <>
      <EnTetePage titre={t("titre")} intro={t("intro")} />
      <div className="mx-auto max-w-6xl px-4 py-14">
        <FormulaireDiagnostic />
      </div>
    </>
  );
}
