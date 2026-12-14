import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AppelDiagnostic } from "@/components/site/appel-diagnostic";
import { CerclesNiveaux } from "@/components/site/cercles-niveaux";
import { EnTetePage } from "@/components/site/en-tete-page";
import { LOCALE } from "@/i18n/request";

const NIVEAUX = ["conditions", "emis", "recu"] as const;
const TEMPS = ["cadrage", "recueil", "analyse", "restitution", "plan-action"] as const;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "methode.meta" });
  return { title: t("titre"), description: t("description") };
}

export default async function PageMethode() {
  const t = await getTranslations({ locale: LOCALE, namespace: "methode" });
  return (
    <>
      <EnTetePage titre={t("titre")} intro={t("intro")} />
      <div className="mx-auto max-w-6xl space-y-20 px-4 py-16">
        <section aria-labelledby="titre-niveaux">
          <h2 id="titre-niveaux" className="text-3xl font-semibold">
            {t("niveauxTitre")}
          </h2>
          <p className="mt-4 max-w-[62ch] leading-relaxed">{t("niveauxIntro")}</p>
          <div className="mt-10 grid items-start gap-12 lg:grid-cols-[20rem_1fr]">
            <CerclesNiveaux />
            <ol className="space-y-10">
              {NIVEAUX.map((n) => (
                <li key={n}>
                  <h3 className="text-2xl font-semibold">
                    <span className="mr-3 font-texte text-base font-semibold text-beige-fonce">
                      {t(`niveaux.${n}.numero`)}
                    </span>
                    {t(`niveaux.${n}.titre`)}
                  </h3>
                  <dl className="mt-3 space-y-3">
                    <div>
                      <dt className="sr-only">{t("question")}</dt>
                      <dd className="max-w-[62ch] font-titre text-xl leading-relaxed text-bleu-fonce">
                        {t(`niveaux.${n}.question`)}
                      </dd>
                    </div>
                    <div>
                      <dt className="font-semibold">{t("moyens")}</dt>
                      <dd className="max-w-[62ch] leading-relaxed">{t(`niveaux.${n}.moyens`)}</dd>
                    </div>
                  </dl>
                </li>
              ))}
            </ol>
          </div>
          <p className="mt-12 max-w-[62ch] border-l-4 border-bleu pl-6 text-lg leading-relaxed">{t("synthese")}</p>
        </section>

        <section aria-labelledby="titre-sources">
          <h2 id="titre-sources" className="text-2xl font-semibold">
            {t("sourcesTitre")}
          </h2>
          <p className="mt-4 max-w-[62ch] leading-relaxed">{t("sources")}</p>
          <p className="mt-6">
            <Link href="/diagnostic-express" className="font-semibold text-bleu-fonce underline">
              {t("diagnosticExpress")}
            </Link>
          </p>
        </section>

        <section aria-labelledby="titre-temps">
          <h2 id="titre-temps" className="text-3xl font-semibold">
            {t("tempsTitre")}
          </h2>
          <p className="mt-4 max-w-[62ch] leading-relaxed">{t("tempsIntro")}</p>
          <ol className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-5">
            {TEMPS.map((cle, i) => (
              <li key={cle} className="border-t-2 border-bleu pt-4">
                <span className="font-titre text-3xl text-bleu" aria-hidden="true">
                  {i + 1}
                </span>
                <h3 className="mt-1 text-xl font-semibold">{t(`temps.${cle}.titre`)}</h3>
                <p className="mt-2 leading-relaxed">{t(`temps.${cle}.texte`)}</p>
              </li>
            ))}
          </ol>
        </section>

        <AppelDiagnostic />
      </div>
    </>
  );
}
