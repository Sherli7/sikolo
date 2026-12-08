import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { AppelDiagnostic } from "@/components/site/appel-diagnostic";
import { EnTetePage } from "@/components/site/en-tete-page";
import { LOCALE } from "@/i18n/request";
import { formaterMontant } from "@/lib/donnees-publiques";
import { chargerTarifsPublics } from "@/lib/donnees-publiques-cache";
import { SLUGS_FORMULES, type UniteTarif } from "@/lib/types-publics";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "formules.meta" });
  return { title: t("titre"), description: t("description") };
}

export default async function PageFormules() {
  const t = await getTranslations({ locale: LOCALE, namespace: "formules" });
  // Vide tant que l'affichage des tarifs n'est pas activé dans les paramètres du site.
  const tarifs = await chargerTarifsPublics();
  const unites = Object.fromEntries(
    (["forfait", "jour", "session", "mois"] as const).map((u) => [u, t(`unites.${u}`)]),
  ) as Record<UniteTarif, string>;

  return (
    <>
      <EnTetePage titre={t("titre")} intro={t("intro")} />
      <div className="mx-auto max-w-6xl px-4 py-16">
        <ul className="grid gap-6 md:grid-cols-2">
          {SLUGS_FORMULES.map((slug) => {
            const tarif = tarifs.find((x) => x.formule === slug);
            const recommandee = slug === "diagnostic";
            return (
              <li
                key={slug}
                className={
                  recommandee
                    ? "rounded-lg border-2 border-bleu bg-white p-6 md:col-span-2"
                    : "rounded-lg border border-border bg-white p-6"
                }
              >
                <article aria-labelledby={`formule-${slug}`}>
                  {recommandee && <p className="mb-2 text-sm font-semibold text-bleu-fonce">{t("recommandee")}</p>}
                  <h2 id={`formule-${slug}`} className="text-2xl font-semibold">
                    {t(`liste.${slug}.nom`)}
                  </h2>
                  <p className="mt-3 max-w-[62ch] leading-relaxed">{t(`liste.${slug}.contenu`)}</p>
                  {tarif && (
                    <p className="mt-4">
                      <span className="text-sm">{t("tarif")} : </span>
                      <span className="font-semibold">{formaterMontant(tarif, unites, t("surDevis"))}</span>
                    </p>
                  )}
                </article>
              </li>
            );
          })}
        </ul>
        <p className="mt-10 max-w-[62ch] text-lg">{t("personnalisee")}</p>
        <div className="mt-6">
          <AppelDiagnostic />
        </div>
      </div>
    </>
  );
}
