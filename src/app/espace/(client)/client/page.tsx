import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { lireMissions } from "@/lib/client/lecture";
import { exigerClient } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { periode } from "./periode";

export default async function PageAccueilClient() {
  const client = await exigerClient();
  const t = await getTranslations({ locale: LOCALE, namespace: "client.accueil" });
  const etats = await getTranslations({ locale: LOCALE, namespace: "espace.etatsMission" });
  const missions = await lireMissions(await clientServeur());
  return (
    <>
      <h1 className="font-titre text-3xl font-semibold">{t("titre")}</h1>
      <p className="mt-2 text-lg">{client.institution}</p>
      {missions.length === 0 ? (
        <p className="mt-6">{t("aucune")}</p>
      ) : (
        <ul className="mt-6 grid gap-4 md:grid-cols-2">
          {missions.map((m) => {
            const dates = periode(t, m.date_debut, m.date_fin);
            return (
              <li key={m.id}>
                <article aria-labelledby={`mission-${m.id}`} className="h-full rounded-lg border border-border bg-white p-5">
                  <h2 id={`mission-${m.id}`} className="text-xl font-semibold">
                    {m.titre}
                  </h2>
                  <p className="mt-1 text-sm">
                    {etats(m.etat)}
                    {dates && <span>, {dates.charAt(0).toLowerCase() + dates.slice(1)}</span>}
                  </p>
                  <ul className="mt-3 space-y-1">
                    {m.plan_disponible && !m.actions_total ? (
                      <li>{t("aucuneAction")}</li>
                    ) : m.plan_disponible ? (
                      <li>
                        {t("avancement", { faites: m.actions_faites ?? 0, total: m.actions_total ?? 0 })}
                        {(m.actions_en_retard ?? 0) > 0 && <span className="font-semibold">, {t("enRetard", { nombre: m.actions_en_retard ?? 0 })}</span>}
                      </li>
                    ) : (
                      <li>{t("planAvecRapport")}</li>
                    )}
                    <li>{t("rapports", { nombre: m.versions })}</li>
                  </ul>
                  <p className="mt-4">
                    <Link href={`/espace/client/missions/${m.id}`} className="font-semibold text-bleu-fonce underline">
                      {t.rich("voirNom", { titre: m.titre, cache: (texte) => <span className="sr-only">{texte}</span> })}
                    </Link>
                  </p>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
