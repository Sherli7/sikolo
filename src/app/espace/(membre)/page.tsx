import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { STATUTS_DEMANDE, type StatutDemande } from "@/lib/espace/demandes";
import { formaterDate } from "@/lib/espace/format";
import { PHASES, etapesDeLaPhase } from "@/lib/espace/parcours";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";

type Compteurs = {
  demandes: Record<StatutDemande, number>;
  missions_en_cours_par_etape: Record<string, number>;
  missions_terminees: number;
  missions_abandonnees: number;
};
type Recente = { id: string; institution: string; created_at: string; statut: StatutDemande };

export default async function TableauDeBord() {
  const membre = await exigerMembre();
  const estAdmin = membre.role === "admin";
  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const supabase = await clientServeur();

  // Chacun voit les chiffres de son périmètre : la fonction s'exécute avec les droits de l'appelant.
  const { data: compteurs } = await supabase.rpc("tableau_de_bord");
  const tb = compteurs as Compteurs | null;
  const demandes = tb?.demandes;
  const parEtape = tb?.missions_en_cours_par_etape ?? {};
  const majuscule = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);

  let requete = supabase.from("demandes").select("id, institution, created_at, statut").order("created_at", { ascending: false }).limit(10);
  if (estAdmin) requete = requete.eq("statut", "nouvelle");
  const { data: recentes } = await requete;
  const liste = (recentes ?? []) as Recente[];

  return (
    <>
      <h1 className="font-titre text-3xl font-semibold">{t("tableauDeBord.salutation", { nom: membre.nom })}</h1>

      <section aria-labelledby="titre-compteurs-demandes" className="mt-8">
        <h2 id="titre-compteurs-demandes" className="text-xl font-semibold">
          {t("tableauDeBord.demandesTitre")}
        </h2>
        <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {STATUTS_DEMANDE.map((s) => (
            <div key={s} className="rounded-lg border border-border bg-white p-4">
              <dt className="text-sm">
                <Link href={`/espace/demandes?statut=${s}`} className="text-bleu-fonce underline">
                  {t(`statuts.${s}`)}
                </Link>
              </dt>
              <dd data-testid={`compteur-${s}`} className="mt-1 font-titre text-3xl font-semibold">
                {demandes?.[s] ?? 0}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section aria-labelledby="titre-compteurs-missions" className="mt-10">
        <h2 id="titre-compteurs-missions" className="text-xl font-semibold">
          {t("tableauDeBord.missionsTitre")}
        </h2>
        <p className="mt-1 text-sm">{t("tableauDeBord.missionsIntro")}</p>
        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          {PHASES.map((p) => {
            const etapes = etapesDeLaPhase(p);
            const total = etapes.reduce((somme, e) => somme + (parEtape[String(e)] ?? 0), 0);
            return (
              <section key={p} aria-labelledby={`phase-${p}-titre`} className="rounded-lg border border-border bg-white p-4">
                <h3 id={`phase-${p}-titre`} className="font-semibold">
                  <Link href={`/espace/missions?phase=${p}`} className="text-bleu-fonce underline">
                    {majuscule(t(`parcours.phases.${p}`))}
                  </Link>
                </h3>
                <p className="mt-1">
                  <span data-testid={`phase-${p}`} className="font-titre text-3xl font-semibold">
                    {total}
                  </span>
                  <span className="sr-only"> {t("tableauDeBord.phaseTotal", { n: total })}</span>
                </p>
                <dl className="mt-3 flex flex-col gap-1 text-sm">
                  {etapes.map((e) => (
                    <div key={e} className="flex justify-between gap-2">
                      <dt>{t(`parcours.etapes.${e}`)}</dt>
                      <dd className="font-semibold">{parEtape[String(e)] ?? 0}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            );
          })}
        </div>
        <dl className="mt-4 flex flex-wrap gap-6">
          <div className="flex items-baseline gap-2">
            <dt>{t("tableauDeBord.terminees")}</dt>
            <dd data-testid="missions-terminees" className="font-semibold">
              {tb?.missions_terminees ?? 0}
            </dd>
          </div>
          <div className="flex items-baseline gap-2">
            <dt>{t("tableauDeBord.abandonnees")}</dt>
            <dd data-testid="missions-abandonnees" className="font-semibold">
              {tb?.missions_abandonnees ?? 0}
            </dd>
          </div>
        </dl>
        <p className="mt-4">
          <Link href="/espace/missions" className="font-semibold text-bleu-fonce underline">
            {t("tableauDeBord.toutesMissions")}
          </Link>
        </p>
      </section>

      <section aria-labelledby="titre-recentes" className="mt-10">
        <h2 id="titre-recentes" className="text-xl font-semibold">
          {estAdmin ? t("tableauDeBord.dernieresAdmin") : t("tableauDeBord.dernieresConsultant")}
        </h2>
        {liste.length === 0 ? (
          <p className="mt-3">{t("tableauDeBord.aucune")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-white">
            {liste.map((d) => (
              <li key={d.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 p-3">
                <Link href={`/espace/demandes/${d.id}`} className="font-medium text-bleu-fonce underline">
                  {d.institution}
                </Link>
                <span className="text-sm">
                  {t(`statuts.${d.statut}`)}, {formaterDate(d.created_at)}
                </span>
              </li>
            ))}
          </ul>
        )}
        <p className="mt-4">
          <Link href="/espace/demandes" className="font-semibold text-bleu-fonce underline">
            {t("tableauDeBord.toutes")}
          </Link>
        </p>
      </section>
    </>
  );
}
