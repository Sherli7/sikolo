import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Introuvable } from "@/components/espace/introuvable";
import { OngletsMission } from "@/components/espace/onglets-mission";
import { LOCALE } from "@/i18n/request";
import { aujourdhuiADouala } from "@/lib/audit/constantes";
import { estEnRetard, ordonnerPlan, type ActionListee } from "@/lib/audit/plan-action";
import { classerRecommandations, type RecommandationListee } from "@/lib/audit/recommandations";
import { estUuid } from "@/lib/espace/format";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { FormulaireAction } from "./formulaire-action";
import { LigneAction } from "./ligne-action";

type Reco = Pick<RecommandationListee, "id" | "intitule" | "effet_attendu" | "effort" | "depend_direction" | "created_at">;

export default async function PlanActionMission({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ recommandation?: string | string[] }> }) {
  await exigerMembre();
  const { id } = await params;
  const { recommandation } = await searchParams;
  if (!estUuid(id)) return <Introuvable />;

  const supabase = await clientServeur();
  const { data: mission } = await supabase.from("missions").select("id, titre, etat").eq("id", id).maybeSingle();
  if (!mission) return <Introuvable />;

  const [{ data: recos }, { data: acts }] = await Promise.all([
    supabase.from("recommandations").select("id, intitule, effet_attendu, effort, depend_direction, created_at").eq("mission_id", id),
    supabase.from("actions").select("id, recommandation_id, intitule, responsable, echeance, indicateur, statut, created_at").eq("mission_id", id),
  ]);
  const recommandations = (recos ?? []) as Reco[];
  const { seul, direction } = classerRecommandations(recommandations);
  const ordre = [...seul, ...direction];
  const lignes = ordonnerPlan(recommandations, (acts ?? []) as ActionListee[]);
  const aujourdhui = aujourdhuiADouala(new Date());
  const preselection = typeof recommandation === "string" && ordre.some((r) => r.id === recommandation) ? recommandation : ordre[0]?.id;

  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const ouvert = mission.etat === "en_cours";
  const colonnes = ["recommandation", "action", "responsable", "echeance", "indicateur", "statut", ...(ouvert ? ["gestes"] : [])];

  return (
    <>
      <p>
        <Link href="/espace/missions" className="font-semibold text-bleu-fonce underline">
          {t("missions.retour")}
        </Link>
      </p>
      <h1 className="mt-4 font-titre text-3xl font-semibold break-words">{mission.titre}</h1>
      <OngletsMission id={id} actif="planAction" />
      <p className="mt-6">{t("planAction.intro")}</p>
      {!ouvert && <p className="mt-3 rounded-lg border-2 border-beige-fonce bg-white p-3 font-semibold">{t("audit.lectureSeule")}</p>}

      {ordre.length === 0 ? (
        <p className="mt-6 font-semibold">{t("planAction.sansRecommandation")}</p>
      ) : (
        <>
          {ouvert && (
            <section id="nouvelle-action" aria-labelledby="titre-nouvelle-action" className="mt-6 scroll-mt-6 rounded-lg border border-dashed border-border p-4">
              <h2 id="titre-nouvelle-action" className="mb-3 text-xl font-semibold">
                {t("planAction.nouvelle")}
              </h2>
              <FormulaireAction prefixe="action-ajout-" recommandations={ordre.map((r) => ({ id: r.id, intitule: r.intitule }))} preselection={preselection} />
            </section>
          )}
          {lignes.length === 0 ? (
            <p className="mt-8">{t("planAction.aucune")}</p>
          ) : (
            <div role="region" aria-labelledby="titre-plan" tabIndex={0} className="mt-8 max-w-full overflow-x-auto rounded-lg border border-border bg-white">
              <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
                <caption id="titre-plan" className="px-3 py-3 text-left font-titre text-2xl font-semibold">
                  {t("planAction.tableau")}
                </caption>
                <thead>
                  <tr>
                    {colonnes.map((c) => (
                      <th key={c} scope="col" className="px-3 py-2 font-semibold">
                        {t(`planAction.colonnes.${c}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {lignes.map(({ recommandation: r, action: a }) => (
                    <LigneAction key={a.id} action={a} recommandation={r.intitule} enRetard={estEnRetard(a, aujourdhui)} ouvert={ouvert} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </>
  );
}
