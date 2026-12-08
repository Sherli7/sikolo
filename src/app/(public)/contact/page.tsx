import type { Metadata } from "next";
import { Suspense } from "react";
import { getTranslations } from "next-intl/server";
import { EnTetePage } from "@/components/site/en-tete-page";
import { LOCALE } from "@/i18n/request";
import { chargerParametresPublics, chargerReseauxSociaux } from "@/lib/donnees-publiques-cache";
import { SLUGS_POLES, type SlugPole } from "@/lib/types-publics";
import { FormulaireDemande } from "./formulaire-demande";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: LOCALE, namespace: "contact.meta" });
  return { title: t("titre"), description: t("description") };
}

/** Lit `?pole=` (lien depuis la page des pôles) pour présélectionner le pôle. */
async function FormulaireSelonPole({ searchParams }: { searchParams: PageProps<"/contact">["searchParams"] }) {
  const { pole } = await searchParams;
  const poleInitial = SLUGS_POLES.includes(pole as SlugPole) ? (pole as SlugPole) : null;
  return <FormulaireDemande poleInitial={poleInitial} />;
}

export default async function PageContact({ searchParams }: PageProps<"/contact">) {
  const t = await getTranslations({ locale: LOCALE, namespace: "contact" });
  const pied = await getTranslations({ locale: LOCALE, namespace: "pied" });
  const [parametres, reseaux] = await Promise.all([chargerParametresPublics(), chargerReseauxSociaux()]);
  const aDesCoordonnees = parametres.email || parametres.telephone || parametres.adresse || reseaux.length > 0;

  return (
    <>
      <EnTetePage titre={t("titre")} intro={t("intro")} />
      <div className="mx-auto grid max-w-6xl gap-12 px-4 py-14 lg:grid-cols-[1fr_18rem]">
        <div className="max-w-2xl">
          <Suspense fallback={<FormulaireDemande />}>
            <FormulaireSelonPole searchParams={searchParams} />
          </Suspense>
        </div>
        {aDesCoordonnees && (
          <aside aria-labelledby="titre-autres-moyens" className="space-y-4">
            <h2 id="titre-autres-moyens" className="text-xl font-semibold">
              {t("autresMoyens")}
            </h2>
            <ul className="space-y-2 [&_a]:text-bleu-fonce [&_a]:underline">
              {parametres.email && (
                <li>
                  <span className="sr-only">{pied("email")} : </span>
                  <a href={`mailto:${parametres.email}`}>{parametres.email}</a>
                </li>
              )}
              {parametres.telephone && (
                <li>
                  <span className="sr-only">{pied("telephone")} : </span>
                  <a href={`tel:${parametres.telephone.replace(/[^\d+]/g, "")}`}>{parametres.telephone}</a>
                </li>
              )}
              {parametres.adresse && <li>{parametres.adresse}</li>}
              {reseaux.map((r) => (
                <li key={r.url}>
                  <a href={r.url} target="_blank" rel="noopener noreferrer">
                    {r.plateforme}
                    <span className="sr-only"> {pied("nouvelOnglet")}</span>
                  </a>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </>
  );
}
