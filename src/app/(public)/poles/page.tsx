import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppelDiagnostic } from "@/components/site/appel-diagnostic";
import { EnTetePage } from "@/components/site/en-tete-page";
import { LOCALE } from "@/i18n/request";
import { SLUGS_POLES } from "@/lib/types-publics";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "poles.meta" });
  return { title: t("titre"), description: t("description") };
}

export default async function PagePoles() {
  const t = await getTranslations({ locale: LOCALE, namespace: "poles" });
  return (
    <>
      <EnTetePage titre={t("titre")} intro={t("intro")} />
      <div className="mx-auto max-w-6xl px-4 py-16">
        <ol className="space-y-14">
          {SLUGS_POLES.map((slug, i) => (
            <li key={slug} id={slug} className="scroll-mt-24">
              <article aria-labelledby={`titre-${slug}`} className="grid gap-6 lg:grid-cols-[6rem_1fr]">
                <span className="font-titre text-5xl leading-none text-beige" aria-hidden="true">
                  {i + 1}
                </span>
                <div className="border-t border-border pt-6 lg:border-t-0 lg:pt-0">
                  {slug === "audit" && (
                    <p className="mb-2 inline-block rounded-full bg-bleu-fonce px-3 py-1 text-sm font-semibold text-white">
                      {t("porteEntree")}
                    </p>
                  )}
                  <h2 id={`titre-${slug}`} className="text-3xl font-semibold">
                    {t(`liste.${slug}.libelle`)}
                  </h2>
                  <p className="mt-4 max-w-[62ch] text-lg leading-relaxed">{t(`liste.${slug}.description`)}</p>
                  {t.has(`liste.${slug}.livrables`) && (
                    <p className="mt-4 max-w-[62ch] leading-relaxed">
                      <span className="font-semibold">{t("livrables")} : </span>
                      {t(`liste.${slug}.livrables`)}
                    </p>
                  )}
                  <div className="mt-6">
                    <AppelDiagnostic pole={slug} libelle={t("demanderPourCePole")} variante="outline" />
                  </div>
                </div>
              </article>
            </li>
          ))}
        </ol>
      </div>
    </>
  );
}
