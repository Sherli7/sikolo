"use client";

import { useTranslations } from "next-intl";
import type { ElementCible, Marquage, Zone } from "@/lib/diagnostic/projection";

const MARQUAGES: Marquage[] = ["present", "a_ameliorer", "non_releve"];
/** Disposition d'une page d'accueil : en-tête, deux colonnes, bandeau des chemins, pied ouvert sur l'extérieur. */
const ZONES: { zone: Zone; place: string }[] = [
  { zone: "ou_suis_je", place: "md:col-span-2" },
  { zone: "offre", place: "" },
  { zone: "nouveautes", place: "" },
  { zone: "chemins", place: "md:col-span-2" },
  { zone: "ouverture", place: "md:col-span-2" },
];
const ETIQUETTE: Record<Marquage, string> = {
  present: "border-bleu-fonce bg-bleu-fonce text-white",
  a_ameliorer: "border-beige-fonce bg-white text-texte",
  non_releve: "border-dashed border-texte/50 bg-white text-texte",
};
const LIGNE: Record<Marquage, string> = {
  present: "border-border bg-white",
  a_ameliorer: "border-beige-fonce bg-white",
  non_releve: "border-dashed border-texte/40 bg-transparent",
};

export function PlanCible({ projection, dependDuJavascript }: { projection: ElementCible[]; dependDuJavascript: boolean }) {
  const t = useTranslations("diagnostic.projection");

  return (
    <section aria-labelledby="titre-plan-cible">
      <h2 id="titre-plan-cible" className="text-2xl font-semibold">{t("titre")}</h2>
      <p className="mt-3 max-w-[62ch] leading-relaxed">{t("intro")}</p>
      <p className="mt-3 max-w-[62ch] text-sm leading-relaxed">{t("regle")}</p>
      {dependDuJavascript && <p className="mt-3 max-w-[62ch] font-semibold leading-relaxed">{t("javascript")}</p>}
      <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2" aria-label={t("decompte")}>
        {MARQUAGES.map((m) => (
          <li key={m} className="font-semibold">{t(`compte.${m}`, { n: projection.filter((e) => e.marquage === m).length })}</li>
        ))}
      </ul>

      <div className="mt-6 rounded-xl border-2 border-bleu-fonce bg-creme p-3 sm:p-4">
        <div className="grid gap-3 md:grid-cols-2">
          {ZONES.map(({ zone, place }) => (
            <div key={zone} className={`rounded-lg border border-bleu-fonce/30 bg-white/60 p-4 ${place}`}>
              <h3 className="font-texte text-lg font-semibold text-bleu-fonce">{t(`zones.${zone}`)}</h3>
              <ul className={`mt-3 grid gap-2 ${zone === "offre" || zone === "nouveautes" ? "" : "sm:grid-cols-2 lg:grid-cols-3"}`}>
                {projection
                  .filter((e) => e.zone === zone)
                  .map((e) => (
                    <li key={e.cle} className={`flex flex-wrap items-center justify-between gap-2 rounded-md border-2 px-3 py-2 ${LIGNE[e.marquage]}`}>
                      <span className="min-w-0 break-words">
                        {t(`elements.${e.cle}`)}
                        {e.valeurs?.date !== undefined && (
                          <span className="block text-sm">{t(`precisions.${e.cle}`, e.valeurs)}</span>
                        )}
                      </span>
                      <span className={`rounded-md border-2 px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${ETIQUETTE[e.marquage]}`}>
                        {t(`marquages.${e.marquage}`)}
                      </span>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
