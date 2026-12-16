import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Introuvable } from "@/components/espace/introuvable";
import { LOCALE } from "@/i18n/request";
import { lireMissions, lirePlan, lireRapports, type RecommandationClient } from "@/lib/client/lecture";
import { estUuid, formaterDate } from "@/lib/espace/format";
import { exigerClient } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { periode } from "../../periode";

export default async function PageMissionClient({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ version?: string }> }) {
  await exigerClient();
  const { id } = await params;
  // Renvoi du lien de téléchargement d'une version retirée entre-temps.
  const versionIndisponible = (await searchParams).version === "indisponible";
  const tc = await getTranslations({ locale: LOCALE, namespace: "client" });
  const retour = { href: "/espace/client", libelle: tc("introuvableRetour") };
  if (!estUuid(id)) return <Introuvable retour={retour} />;

  const supabase = await clientServeur();
  const mission = (await lireMissions(supabase)).find((m) => m.id === id);
  if (!mission) return <Introuvable retour={retour} />;
  const [rapports, plan] = await Promise.all([lireRapports(supabase, id), lirePlan(supabase, id)]);

  const t = await getTranslations({ locale: LOCALE, namespace: "client.mission" });
  const ta = await getTranslations({ locale: LOCALE, namespace: "client.accueil" });
  const etats = await getTranslations({ locale: LOCALE, namespace: "espace.etatsMission" });
  const dates = periode(ta, mission.date_debut, mission.date_fin);
  const close = mission.etat !== "en_cours";
  const groupes = (["seul", "direction"] as const).map((g) => ({ groupe: g, recommandations: (plan ?? []).filter((r) => r.groupe === g) }));

  return (
    <>
      <p>
        <Link href="/espace/client" className="font-semibold text-bleu-fonce underline">
          {t("retour")}
        </Link>
      </p>
      <h1 className="mt-4 font-titre text-3xl font-semibold">{mission.titre}</h1>
      <p className="mt-2">
        {etats(mission.etat)}
        {dates && <span>, {dates.charAt(0).toLowerCase() + dates.slice(1)}</span>}
      </p>
      {close && mission.cloturee_le && <p className="mt-2 font-semibold">{t("suiviTermine", { date: formaterDate(mission.cloturee_le) })}</p>}

      <section aria-labelledby="titre-rapports" className="mt-8">
        <h2 id="titre-rapports" className="text-2xl font-semibold">
          {t("rapports")}
        </h2>
        {versionIndisponible && (
          <p role="alert" className="mt-3 rounded-lg border-2 border-beige-fonce bg-white p-3 font-semibold">
            {t("versionIndisponible")}
          </p>
        )}
        {rapports.length === 0 ? (
          <p className="mt-3">{t("aucunRapport")}</p>
        ) : (
          <ul className="mt-3 space-y-3">
            {rapports.map((r) => (
              <li key={r.id} className="rounded-lg border border-border bg-white p-4">
                <a href={`/espace/client/missions/${id}/rapports/${r.id}`} className="font-semibold text-bleu-fonce underline">
                  {t("telecharger", { version: r.version })}
                </a>
                <p className="mt-1 text-sm">{t("versionMeta", { date: formaterDate(r.disponible_le), taille: Math.max(1, Math.round(r.taille / 1024)) })}</p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="titre-plan" className="mt-10">
        <h2 id="titre-plan" className="text-2xl font-semibold">
          {t("plan")}
        </h2>
        {plan === null ? (
          <p className="mt-3">{t("planPlusTard")}</p>
        ) : plan.length === 0 ? (
          <p className="mt-3">{t("aucuneAction")}</p>
        ) : (
          groupes
            .filter((g) => g.recommandations.length > 0)
            .map((g) => (
              <div key={g.groupe} className="mt-6">
                <h3 className="text-xl font-semibold">{t(`groupes.${g.groupe}`)}</h3>
                {g.recommandations.map((r) => (
                  <Recommandation key={r.id} recommandation={r} close={close} />
                ))}
              </div>
            ))
        )}
      </section>
    </>
  );
}

async function Recommandation({ recommandation: r, close }: { recommandation: RecommandationClient; close: boolean }) {
  const t = await getTranslations({ locale: LOCALE, namespace: "client.mission" });
  const statuts = await getTranslations({ locale: LOCALE, namespace: "espace.planAction.statuts" });
  const titre = `reco-${r.id}`;
  return (
    <section aria-labelledby={titre} className="mt-4 rounded-lg border border-border bg-white p-4">
      <h4 id={titre} className="font-semibold">
        {r.intitule}
      </h4>
      {r.actions.length === 0 ? (
        <p className="mt-2">{t("aucuneAction")}</p>
      ) : (
        <div role="group" aria-labelledby={titre} tabIndex={0} className="mt-3 overflow-x-auto rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bleu-fonce">
          <table aria-labelledby={titre} className="w-full min-w-[40rem] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="py-2 pr-3">{t("colonnes.action")}</th>
                <th scope="col" className="py-2 pr-3">{t("colonnes.responsable")}</th>
                <th scope="col" className="py-2 pr-3">{t("colonnes.echeance")}</th>
                <th scope="col" className="py-2 pr-3">{t("colonnes.indicateur")}</th>
                <th scope="col" className="py-2">{t("colonnes.statut")}</th>
              </tr>
            </thead>
            <tbody>
              {r.actions.map((a) => (
                <tr key={a.id} className="border-b border-border align-top last:border-0">
                  <th scope="row" className="py-2 pr-3 font-normal">
                    {a.intitule}
                  </th>
                  <td className="py-2 pr-3">{a.responsable}</td>
                  <td className="py-2 pr-3">{formaterDate(a.echeance)}</td>
                  <td className="py-2 pr-3">{a.indicateur}</td>
                  <td className="py-2">
                    {statuts(a.statut)}
                    {a.en_retard && !close && <strong className="mt-1 block w-fit rounded bg-destructive/10 px-2 py-0.5 text-destructive">{t("enRetard")}</strong>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
