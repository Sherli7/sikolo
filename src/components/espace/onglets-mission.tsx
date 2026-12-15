import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";

export type OngletMission =
  "suivi" | "audit" | "recommandations" | "planAction" | "rapport";

const ONGLETS: { cle: OngletMission; chemin: string }[] = [
  { cle: "suivi", chemin: "" },
  { cle: "audit", chemin: "/audit" },
  { cle: "recommandations", chemin: "/recommandations" },
  { cle: "planAction", chemin: "/plan-action" },
  { cle: "rapport", chemin: "/rapport" },
];

/** Sections de la fiche mission : de vrais liens (une URL par section), l'onglet courant marqué aria-current. */
export async function OngletsMission({
  id,
  actif,
}: {
  id: string;
  actif: OngletMission;
}) {
  const t = await getTranslations({
    locale: LOCALE,
    namespace: "espace.missions.onglets",
  });
  return (
    <nav aria-label={t("navigation")} className="mt-4 border-b border-border">
      <ul className="flex flex-wrap gap-x-6">
        {ONGLETS.map((o) => (
          <li key={o.cle}>
            <Link
              href={`/espace/missions/${id}${o.chemin}`}
              aria-current={o.cle === actif ? "page" : undefined}
              className={
                o.cle === actif
                  ? "-mb-px inline-block border-b-4 border-bleu-fonce py-2 font-semibold text-texte"
                  : "-mb-px inline-block border-b-4 border-transparent py-2 text-bleu-fonce underline underline-offset-4 hover:border-border"
              }
            >
              {t(o.cle)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
