import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";

const POINTS = ["systeme", "verification", "donnees", "autonomie"] as const;

/** Ce que l'agence apporte qu'un outil d'intelligence artificielle ne fournit pas. Pas une séquence : pas de numéros. */
export async function ApportHumain() {
  const t = await getTranslations({ locale: LOCALE, namespace: "accueil.ia" });
  return (
    <section aria-labelledby="titre-ia">
      <h2 id="titre-ia" className="max-w-3xl text-3xl font-semibold">
        {t("titre")}
      </h2>
      <ul className="mt-8 grid gap-x-12 gap-y-8 sm:grid-cols-2">
        {POINTS.map((p) => (
          <li key={p} className="border-l-2 border-bleu-fonce pl-5">
            <h3 className="font-titre text-2xl font-semibold text-bleu-fonce">{t(`points.${p}.titre`)}</h3>
            <p className="mt-2 max-w-[52ch] leading-relaxed">{t(`points.${p}.texte`)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
