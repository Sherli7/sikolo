import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { ACompleter } from "@/components/site/a-completer";
import { EnTetePage } from "@/components/site/en-tete-page";
import { LOCALE } from "@/i18n/request";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "legal.mentions.meta" });
  // Non indexée tant que les informations de l'éditeur ne sont pas complétées.
  return { title: t("titre"), description: t("description"), robots: { index: false } };
}

export default async function PageMentionsLegales() {
  const t = await getTranslations({ locale: LOCALE, namespace: "legal.mentions" });
  return (
    <>
      <EnTetePage titre={t("titre")} />
      <div className="mx-auto max-w-3xl space-y-10 px-4 py-14 leading-relaxed">
        <section>
          <h2 className="text-2xl font-semibold">{t("editeurTitre")}</h2>
          <p className="mt-3">
            <ACompleter>{t("editeur")}</ACompleter>
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">{t("publicationTitre")}</h2>
          <p className="mt-3">
            <ACompleter>{t("publication")}</ACompleter>
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">{t("hebergementTitre")}</h2>
          <p className="mt-3">{t("hebergement")}</p>
          <p className="mt-2">
            <ACompleter>{t("hebergementComplement")}</ACompleter>
          </p>
        </section>
        <section>
          <h2 className="text-2xl font-semibold">{t("proprieteTitre")}</h2>
          <p className="mt-3">{t("propriete")}</p>
        </section>
      </div>
    </>
  );
}
