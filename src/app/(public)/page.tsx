import Image from "next/image";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { AppelDiagnostic } from "@/components/site/appel-diagnostic";
import { ApportHumain } from "@/components/site/apport-humain";
import { CerclesNiveaux } from "@/components/site/cercles-niveaux";
import { QuatreVerbes } from "@/components/site/quatre-verbes";
import { Button } from "@/components/ui/button";
import { LOCALE } from "@/i18n/request";
import { SLUGS_POLES } from "@/lib/types-publics";

export default async function Accueil() {
  const marque = await getTranslations({ locale: LOCALE, namespace: "marque" });
  const t = await getTranslations({ locale: LOCALE, namespace: "accueil" });
  const poles = await getTranslations({ locale: LOCALE, namespace: "poles" });

  return (
    <>
      <section aria-labelledby="titre-accueil" className="border-b border-border bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:py-24 lg:grid-cols-[1fr_auto]">
          <div>
            <p className="text-base font-semibold text-beige-fonce">{t("surtitre")}</p>
            <h1 id="titre-accueil" className="mt-4 max-w-3xl text-4xl leading-[1.1] font-semibold text-bleu sm:text-6xl">
              {marque("slogan")}
            </h1>
            <p className="mt-8 max-w-[52ch] text-xl leading-relaxed font-medium text-bleu-fonce">{t("accroche")}</p>
            <p className="mt-4 max-w-[58ch] text-lg leading-relaxed">{t("intro")}</p>
            <div className="mt-10 flex flex-wrap gap-4">
              <AppelDiagnostic />
              <Button asChild size="lg" variant="outline" className="h-auto min-h-11 bg-white px-5 py-2 text-base whitespace-normal">
                <Link href="/diagnostic-express">{t("diagnosticExpress")}</Link>
              </Button>
            </div>
          </div>
          <Image
            src="/logo.png"
            alt={marque("logoAlt")}
            width={320}
            height={320}
            priority
            className="mx-auto hidden size-72 lg:block"
          />
        </div>
      </section>

      <div className="mx-auto max-w-6xl space-y-24 px-4 py-20">
        <ApportHumain />

        <QuatreVerbes />

        <section aria-labelledby="titre-poles">
          <h2 id="titre-poles" className="text-3xl font-semibold">
            {t("polesTitre")}
          </h2>
          <ul className="mt-8 divide-y divide-border border-y border-border">
            {SLUGS_POLES.map((slug) => (
              <li key={slug}>
                <Link
                  href={`/poles#${slug}`}
                  className="flex items-baseline justify-between gap-4 py-5 font-titre text-xl hover:text-bleu-fonce hover:underline sm:text-2xl"
                >
                  <span>{poles(`liste.${slug}.libelle`)}</span>
                  {slug === "audit" && (
                    <span className="shrink-0 font-texte text-sm font-semibold text-bleu-fonce">{poles("porteEntree")}</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-6">
            <Link href="/poles" className="font-semibold text-bleu-fonce underline">
              {t("polesLien")}
            </Link>
          </p>
        </section>

        <section aria-labelledby="titre-methode" className="grid items-center gap-12 lg:grid-cols-[1fr_18rem]">
          <div>
            <h2 id="titre-methode" className="text-3xl font-semibold">
              {t("methodeTitre")}
            </h2>
            <p className="mt-4 max-w-[58ch] text-lg leading-relaxed">{t("methodeTexte")}</p>
            <p className="mt-6">
              <Link href="/methode" className="font-semibold text-bleu-fonce underline">
                {t("methodeLien")}
              </Link>
            </p>
          </div>
          <div className="mx-auto w-56 lg:w-72">
            <CerclesNiveaux />
          </div>
        </section>

        <section aria-labelledby="titre-appel" className="rounded-lg bg-bleu-fonce px-6 py-12 text-white sm:px-12">
          <h2 id="titre-appel" className="text-3xl font-semibold text-white">
            {t("appelTitre")}
          </h2>
          <p className="mt-4 max-w-[58ch] text-lg leading-relaxed">{t("appelTexte")}</p>
          <div className="mt-8">
            <AppelDiagnostic variante="inverse" />
          </div>
        </section>
      </div>
    </>
  );
}
