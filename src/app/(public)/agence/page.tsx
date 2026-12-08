import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppelDiagnostic } from "@/components/site/appel-diagnostic";
import { EnTetePage } from "@/components/site/en-tete-page";
import { QuatreVerbes } from "@/components/site/quatre-verbes";
import { LOCALE } from "@/i18n/request";

const VALEURS = ["savoir", "integrite", "excellence", "innovation", "responsabilite", "proximite"] as const;
const AVEC_PRECISION = new Set(["integrite", "responsabilite"]);

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "agence.meta" });
  return { title: t("titre"), description: t("description") };
}

export default async function PageAgence() {
  const t = await getTranslations({ locale: LOCALE, namespace: "agence" });
  const v = await getTranslations({ locale: LOCALE, namespace: "valeurs" });
  const marque = await getTranslations({ locale: LOCALE, namespace: "marque" });

  return (
    <>
      <EnTetePage titre={t("titre")} intro={t("presentation")}>
        <p className="mt-4 max-w-[62ch] leading-relaxed">{t("specialisation")}</p>
      </EnTetePage>

      <div className="mx-auto max-w-6xl space-y-20 px-4 py-16">
        <section aria-labelledby="titre-mission" className="grid gap-10 lg:grid-cols-2">
          <div>
            <h2 id="titre-mission" className="text-2xl font-semibold">
              {t("missionTitre")}
            </h2>
            <p className="mt-4 max-w-[62ch] leading-relaxed">{t("mission")}</p>
          </div>
          <div>
            <h2 className="text-2xl font-semibold">{t("visionTitre")}</h2>
            <p className="mt-4 max-w-[62ch] font-titre text-xl leading-relaxed">{t("vision")}</p>
          </div>
        </section>

        <section aria-labelledby="titre-proposition" className="border-l-4 border-bleu pl-6">
          <h2 id="titre-proposition" className="text-2xl font-semibold">
            {t("propositionTitre")}
          </h2>
          <p className="mt-4 max-w-[62ch] text-lg leading-relaxed">{t("proposition")}</p>
          <p className="mt-4 max-w-[62ch] leading-relaxed">{t("propositionPrecision")}</p>
        </section>

        <QuatreVerbes />

        <section aria-labelledby="titre-transfert">
          <h2 id="titre-transfert" className="text-2xl font-semibold">
            {t("transfertTitre")}
          </h2>
          <p className="mt-4 max-w-[62ch] leading-relaxed">{t("transfert")}</p>
        </section>

        <section aria-labelledby="titre-valeurs">
          <h2 id="titre-valeurs" className="text-2xl font-semibold">
            {v("titre")}
          </h2>
          <ul className="mt-6 flex flex-wrap gap-3">
            {VALEURS.map((cle) => (
              <li key={cle} className="rounded-full border border-beige bg-white px-4 py-2 font-titre text-lg">
                {v(`liste.${cle}.nom`)}
              </li>
            ))}
          </ul>
          <dl className="mt-8 grid gap-6 lg:grid-cols-2">
            {VALEURS.filter((cle) => AVEC_PRECISION.has(cle)).map((cle) => (
              <div key={cle}>
                <dt className="font-semibold">{v(`liste.${cle}.nom`)}</dt>
                <dd className="mt-1 max-w-[62ch] leading-relaxed">{v(`liste.${cle}.precision`)}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="titre-nom" className="grid gap-10 lg:grid-cols-2">
          <div>
            <h2 id="titre-nom" className="text-2xl font-semibold">
              {t("nomTitre")}
            </h2>
            <p className="mt-4 max-w-[62ch] leading-relaxed">{t("nom")}</p>
            <p className="mt-4 max-w-[62ch] leading-relaxed">{t("nomDescripteur")}</p>
          </div>
          <div>
            <h2 className="text-2xl font-semibold">{t("signatureTitre")}</h2>
            <p className="mt-4 font-titre text-2xl text-bleu-fonce italic">{marque("signature")}</p>
            <p className="mt-4 max-w-[62ch] leading-relaxed">{t("signatureExplication")}</p>
          </div>
        </section>

        <AppelDiagnostic />
      </div>
    </>
  );
}
