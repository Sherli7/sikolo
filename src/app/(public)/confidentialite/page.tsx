import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ACompleter } from "@/components/site/a-completer";
import { EnTetePage } from "@/components/site/en-tete-page";
import { LOCALE } from "@/i18n/request";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "legal.confidentialite.meta" });
  // Non indexée tant que le responsable du traitement n'est pas renseigné.
  return { title: t("titre"), description: t("description"), robots: { index: false } };
}

const SECTIONS = ["donnees", "diagnostic", "finalite", "conservation", "hebergement"] as const;

export default async function PageConfidentialite() {
  const t = await getTranslations({ locale: LOCALE, namespace: "legal.confidentialite" });
  return (
    <>
      <EnTetePage titre={t("titre")} />
      <div className="mx-auto max-w-3xl space-y-10 px-4 py-14 leading-relaxed">
        <section>
          <h2 className="text-2xl font-semibold">{t("responsableTitre")}</h2>
          <p className="mt-3">
            <ACompleter>{t("responsable")}</ACompleter>
          </p>
        </section>
        {SECTIONS.map((cle) => (
          <section key={cle}>
            <h2 className="text-2xl font-semibold">{t(`${cle}Titre`)}</h2>
            <p className="mt-3">{t(cle)}</p>
          </section>
        ))}
        <section>
          <h2 className="text-2xl font-semibold">{t("droitsTitre")}</h2>
          <p className="mt-3">{t("droits")}</p>
          <p className="mt-2">
            <ACompleter>{t("droitsContact")}</ACompleter>
          </p>
        </section>
      </div>
    </>
  );
}
