import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import type { ParametresPublics, ReseauSocial } from "@/lib/types-publics";

type Props = {
  parametres?: ParametresPublics;
  reseaux?: ReseauSocial[];
};

export async function PiedDePage({ parametres, reseaux = [] }: Props) {
  const t = await getTranslations({ locale: LOCALE, namespace: "pied" });
  const marque = await getTranslations({ locale: LOCALE, namespace: "marque" });
  const coordonnees = [
    parametres?.email && { cle: "email", contenu: <a href={`mailto:${parametres.email}`}>{parametres.email}</a> },
    parametres?.telephone && {
      cle: "telephone",
      contenu: <a href={`tel:${parametres.telephone.replace(/[^\d+]/g, "")}`}>{parametres.telephone}</a>,
    },
    parametres?.adresse && { cle: "adresse", contenu: <span>{parametres.adresse}</span> },
  ].filter(Boolean) as { cle: "email" | "telephone" | "adresse"; contenu: React.ReactNode }[];

  return (
    <footer className="mt-auto border-t border-border bg-white">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <p className="font-titre text-lg font-semibold text-bleu-fonce">{marque("nom")}</p>
          <p className="mt-2 font-titre text-base italic">{marque("signature")}</p>
        </div>
        {coordonnees.length > 0 && (
          <div>
            <h2 className="font-texte text-base font-semibold">{t("coordonnees")}</h2>
            <dl className="mt-3 space-y-2 text-sm">
              {coordonnees.map(({ cle, contenu }) => (
                <div key={cle}>
                  <dt className="sr-only">{t(cle)}</dt>
                  <dd className="[&_a]:text-bleu-fonce [&_a]:underline">{contenu}</dd>
                </div>
              ))}
            </dl>
          </div>
        )}
        <div className="space-y-6">
          {reseaux.length > 0 && (
            <div>
              <h2 className="font-texte text-base font-semibold">{t("reseaux")}</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {reseaux.map((r) => (
                  <li key={r.url}>
                    <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-bleu-fonce underline">
                      {r.plateforme}
                      <span className="sr-only"> {t("nouvelOnglet")}</span>
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <h2 className="font-texte text-base font-semibold">{t("legal")}</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li>
                <Link href="/diagnostic-express" className="text-bleu-fonce underline">
                  {t("diagnosticExpress")}
                </Link>
              </li>
              <li>
                <Link href="/mentions-legales" className="text-bleu-fonce underline">
                  {t("mentionsLegales")}
                </Link>
              </li>
              <li>
                <Link href="/confidentialite" className="text-bleu-fonce underline">
                  {t("confidentialite")}
                </Link>
              </li>
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
