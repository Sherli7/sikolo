import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";

const VERBES = ["diagnostiquer", "structurer", "transmettre", "transformer"] as const;

/** Les quatre verbes, dans l'ordre du mémoire : c'est une séquence, d'où la numérotation. */
export async function QuatreVerbes() {
  const t = await getTranslations({ locale: LOCALE, namespace: "verbes" });
  return (
    <section aria-labelledby="titre-verbes">
      <h2 id="titre-verbes" className="text-3xl font-semibold">
        {t("titre")}
      </h2>
      <ol className="mt-8 grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-4">
        {VERBES.map((v, i) => (
          <li key={v} className="border-t-2 border-beige pt-4">
            <span className="font-titre text-sm text-beige-fonce" aria-hidden="true">
              {i + 1}
            </span>
            <p className="mt-1 font-titre text-2xl font-semibold text-bleu-fonce">{t(`liste.${v}.verbe`)}</p>
            <p className="mt-2 leading-relaxed">{t(`liste.${v}.definition`)}</p>
          </li>
        ))}
      </ol>
      <p className="mt-8 max-w-[62ch] text-base italic">{t("ordre")}</p>
    </section>
  );
}
