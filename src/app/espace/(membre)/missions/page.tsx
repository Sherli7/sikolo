import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Pagination, TAILLE_PAGE, numeroDePage } from "@/components/espace/pagination";
import { Button } from "@/components/ui/button";
import { LOCALE } from "@/i18n/request";
import { ETAPES, ETATS_MISSION, PHASES, etapesDeLaPhase, phaseDeLEtape, type Etape, type EtatMission } from "@/lib/espace/parcours";
import { membresAssignables, nomsDesProfils } from "@/lib/espace/profils";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";

type Ligne = { id: string; titre: string; etape: Etape; etat: EtatMission; consultant_id: string | null; institutions: { nom: string } | null };

const premier = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export default async function PageMissions({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const membre = await exigerMembre();
  const estAdmin = membre.role === "admin";
  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const params = await searchParams;

  // État « en cours » par défaut ; « toutes » enlève le filtre.
  const etatDemande = premier(params.etat);
  const etat: EtatMission | "toutes" = etatDemande === "toutes" ? "toutes" : (ETATS_MISSION.find((e) => e === etatDemande) ?? "en_cours");
  const phase = PHASES.find((p) => p === premier(params.phase));
  const etapeDemandee = Number(premier(params.etape));
  const etape = ETAPES.find((e) => e === etapeDemandee);
  const consultant = estAdmin ? premier(params.consultant) : "";
  const page = numeroDePage(params.page);

  const supabase = await clientServeur();
  let requete = supabase
    .from("missions")
    .select("id, titre, etape, etat, consultant_id, institutions(nom)", { count: "exact" })
    .order("updated_at", { ascending: false })
    .range((page - 1) * TAILLE_PAGE, page * TAILLE_PAGE - 1);
  if (etat !== "toutes") requete = requete.eq("etat", etat);
  if (etape) requete = requete.eq("etape", etape);
  else if (phase) requete = requete.in("etape", etapesDeLaPhase(phase));
  if (consultant === "personne") requete = requete.is("consultant_id", null);
  else if (consultant) requete = requete.eq("consultant_id", consultant);
  const { data, count } = await requete;
  const lignes = (data ?? []) as unknown as Ligne[];
  const noms = await nomsDesProfils(supabase, lignes.map((l) => l.consultant_id));
  const membres = estAdmin ? await membresAssignables(supabase) : [];

  const parametres: Record<string, string> = {};
  if (etat !== "en_cours") parametres.etat = etat;
  if (phase) parametres.phase = phase;
  if (etape) parametres.etape = String(etape);
  if (consultant) parametres.consultant = consultant;
  const filtre = Object.keys(parametres).length > 0;
  const libellesEtat: Record<EtatMission | "toutes", string> = {
    en_cours: t("missions.filtres.enCours"),
    terminee: t("missions.filtres.terminees"),
    abandonnee: t("missions.filtres.abandonnees"),
    toutes: t("missions.filtres.toutes"),
  };
  const champ = "h-10 min-w-0 max-w-full rounded-lg border border-input bg-white px-2";

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-4">
        <h1 className="font-titre text-3xl font-semibold">{t("missions.titre")}</h1>
        {estAdmin && (
          <Link href="/espace/missions/nouvelle" className="rounded-lg bg-bleu-fonce px-4 py-2 font-semibold text-white">
            {t("missions.nouvelle")}
          </Link>
        )}
      </div>
      <p className="mt-3 max-w-[70ch]">{estAdmin ? t("missions.introAdmin") : t("missions.introConsultant")}</p>

      <form method="get" aria-labelledby="titre-filtres-missions" className="mt-6 rounded-lg border border-border bg-white p-4">
        <h2 id="titre-filtres-missions" className="text-lg font-semibold">
          {t("missions.filtres.titre")}
        </h2>
        <div className="mt-3 flex flex-wrap items-end gap-4">
          <div className="flex flex-col gap-1">
            <label htmlFor="filtre-etat" className="font-medium">
              {t("missions.filtres.etat")}
            </label>
            <select id="filtre-etat" name="etat" defaultValue={etat} className={champ}>
              {(["en_cours", "terminee", "abandonnee", "toutes"] as const).map((e) => (
                <option key={e} value={e}>
                  {libellesEtat[e]}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="filtre-phase" className="font-medium">
              {t("missions.filtres.phase")}
            </label>
            <select id="filtre-phase" name="phase" defaultValue={phase ?? ""} className={champ}>
              <option value="">{t("missions.filtres.toutesPhases")}</option>
              {PHASES.map((p) => (
                <option key={p} value={p}>
                  {majuscule(t(`parcours.phases.${p}`))}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="filtre-etape" className="font-medium">
              {t("missions.filtres.etape")}
            </label>
            <select id="filtre-etape" name="etape" defaultValue={etape ?? ""} className={champ}>
              <option value="">{t("missions.filtres.toutesEtapes")}</option>
              {ETAPES.map((e) => (
                <option key={e} value={e}>
                  {t("missions.selecteur.option", { n: e, etape: t(`parcours.etapes.${e}`) })}
                </option>
              ))}
            </select>
          </div>
          {estAdmin && (
            <div className="flex flex-col gap-1">
              <label htmlFor="filtre-consultant" className="font-medium">
                {t("missions.filtres.consultant")}
              </label>
              <select id="filtre-consultant" name="consultant" defaultValue={consultant} className={champ}>
                <option value="">{t("missions.filtres.tous")}</option>
                <option value="personne">{t("missions.filtres.personne")}</option>
                {membres.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nom}
                  </option>
                ))}
              </select>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-4">
            <Button type="submit">{t("missions.filtres.appliquer")}</Button>
            {filtre && (
              <Link href="/espace/missions" className="font-semibold text-bleu-fonce underline">
                {t("missions.filtres.effacer")}
              </Link>
            )}
          </div>
        </div>
      </form>

      <p className="mt-6">{t("missions.nombre", { n: count ?? 0 })}</p>
      {lignes.length === 0 ? (
        <p className="mt-3">{t("missions.aucune")}</p>
      ) : (
        <div className="mt-3 overflow-x-auto rounded-lg border border-border bg-white">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead className="border-b border-border">
              <tr>
                <th scope="col" className="p-3">{t("missions.colonnes.titre")}</th>
                <th scope="col" className="p-3">{t("missions.colonnes.institution")}</th>
                <th scope="col" className="p-3">{t("missions.colonnes.etape")}</th>
                <th scope="col" className="p-3">{t("missions.colonnes.consultant")}</th>
                <th scope="col" className="p-3">{t("missions.colonnes.etat")}</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((m) => (
                <tr key={m.id} className="border-b border-border align-top last:border-0">
                  <th scope="row" className="p-3 font-medium">
                    <Link href={`/espace/missions/${m.id}`} className="text-bleu-fonce underline">
                      {m.titre}
                    </Link>
                  </th>
                  <td className="p-3">{m.institutions?.nom ?? "—"}</td>
                  <td className="p-3">
                    {t(`parcours.etapes.${m.etape}`)}
                    <span className="block text-muted-foreground">{majuscule(t(`parcours.phases.${phaseDeLEtape(m.etape)}`))}</span>
                  </td>
                  <td className="p-3">{m.consultant_id ? (noms.get(m.consultant_id) ?? "—") : t("missions.nonAttribuee")}</td>
                  <td className="p-3">{t(`etatsMission.${m.etat}`)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pagination page={page} total={count ?? 0} chemin="/espace/missions" parametres={parametres} />
    </>
  );
}
