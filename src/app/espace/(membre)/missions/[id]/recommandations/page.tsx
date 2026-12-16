import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Introuvable } from "@/components/espace/introuvable";
import { OngletsMission } from "@/components/espace/onglets-mission";
import { LOCALE } from "@/i18n/request";
import { classerRecommandations, type RecommandationListee } from "@/lib/audit/recommandations";
import { estUuid } from "@/lib/espace/format";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { CarteRecommandation } from "./carte-recommandation";
import { ZoneAnnonce } from "@/components/espace/annonce";
import { AjoutRecommandation, type ObservationACocher } from "./formulaire-recommandation";

type Ligne = Omit<RecommandationListee, "observations"> & { recommandation_observations: { observations: ObservationACocher | null }[]; actions: { id: string }[] };

const parNiveauPuisDate = (x: ObservationACocher, y: ObservationACocher) => x.niveau - y.niveau || y.observe_le.localeCompare(x.observe_le);

export default async function RecommandationsMission({ params }: { params: Promise<{ id: string }> }) {
  await exigerMembre();
  const { id } = await params;
  if (!estUuid(id)) return <Introuvable />;

  const supabase = await clientServeur();
  const { data: mission } = await supabase.from("missions").select("id, titre, etat").eq("id", id).maybeSingle();
  if (!mission) return <Introuvable />;

  const [{ data: lignes }, { data: obs }] = await Promise.all([
    supabase
      .from("recommandations")
      .select("id, intitule, description, effet_attendu, effort, depend_direction, created_at, recommandation_observations(observations(id, niveau, observe_le, nature, constat)), actions(id)")
      .eq("mission_id", id),
    supabase.from("observations").select("id, niveau, observe_le, nature, constat").eq("mission_id", id),
  ]);

  const lues = (lignes ?? []) as unknown as Ligne[];
  const nbActions = new Map(lues.map((l) => [l.id, l.actions.length]));
  const recommandations: RecommandationListee[] = lues.map(({ recommandation_observations, ...r }) => ({
    ...r,
    observations: recommandation_observations
      .map((l) => l.observations)
      .filter((o): o is ObservationACocher => o !== null)
      .sort(parNiveauPuisDate),
  }));
  const observations = ((obs ?? []) as ObservationACocher[]).sort(parNiveauPuisDate);
  const { seul, direction } = classerRecommandations(recommandations);

  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const ouvert = mission.etat === "en_cours";

  const groupe = (cle: "seul" | "direction", liste: RecommandationListee[]) => (
    <section aria-labelledby={`groupe-${cle}`} className="flex flex-col gap-3">
      <h2 id={`groupe-${cle}`} className="font-titre text-2xl font-semibold">
        {t(`recommandations.groupes.${cle}`)}
      </h2>
      {liste.length === 0 ? (
        <p>{t("recommandations.groupeVide")}</p>
      ) : (
        liste.map((r) => <CarteRecommandation key={r.id} missionId={id} recommandation={r} nbActions={nbActions.get(r.id) ?? 0} observations={observations} ouvert={ouvert} />)
      )}
    </section>
  );

  return (
    <>
      <p>
        <Link href="/espace/missions" className="font-semibold text-bleu-fonce underline">
          {t("missions.retour")}
        </Link>
      </p>
      <h1 className="mt-4 font-titre text-3xl font-semibold break-words">{mission.titre}</h1>
      <OngletsMission id={id} actif="recommandations" />
      <p className="mt-6">{t("recommandations.intro")}</p>
      {!ouvert && <p className="mt-3 rounded-lg border-2 border-beige-fonce bg-white p-3 font-semibold">{t("audit.lectureSeule")}</p>}
      <ZoneAnnonce>
        {ouvert && (
          <section aria-labelledby="nouvelle-recommandation" className="mt-6 rounded-lg border border-dashed border-border p-4">
            <h2 id="nouvelle-recommandation" className="text-xl font-semibold">
              {t("recommandations.nouvelle")}
            </h2>
            <AjoutRecommandation missionId={id} observations={observations} />
          </section>
        )}
        <div className="mt-8 flex flex-col gap-10">
          {groupe("seul", seul)}
          {groupe("direction", direction)}
        </div>
      </ZoneAnnonce>
    </>
  );
}
