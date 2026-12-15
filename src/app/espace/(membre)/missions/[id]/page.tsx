import Link from "next/link";
import { Introuvable } from "@/components/espace/introuvable";
import { getTranslations } from "next-intl/server";
import { Journal } from "@/components/espace/journal";
import { Notes } from "@/components/espace/notes";
import { OngletsMission } from "@/components/espace/onglets-mission";
import { SelecteurEtape } from "@/components/espace/selecteur-etape";
import { LOCALE } from "@/i18n/request";
import { estUuid, formaterDate } from "@/lib/espace/format";
import { phaseDeLEtape, type Etape, type EtatMission } from "@/lib/espace/parcours";
import { membresAssignables, nomsDesProfils } from "@/lib/espace/profils";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { AutorisationIa, ClotureMission, ConsultantMission, DatesMission, ReouvertureMission, VisibiliteClient } from "./suivi-mission";

type Mission = {
  id: string;
  titre: string;
  etape: Etape;
  etat: EtatMission;
  formule: string | null;
  consultant_id: string | null;
  date_debut: string | null;
  date_fin: string | null;
  motif_cloture: string | null;
  cloturee_le: string | null;
  demande_id: string | null;
  institution_id: string;
  visible_client: boolean;
  ia_autorisee: boolean;
  institutions: { nom: string } | null;
};

export default async function FicheMission({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const membre = await exigerMembre();
  const { id } = await params;
  if (!estUuid(id)) return <Introuvable />;

  const supabase = await clientServeur();
  const { data } = await supabase
    .from("missions")
    .select("id, titre, etape, etat, formule, consultant_id, date_debut, date_fin, motif_cloture, cloturee_le, demande_id, institution_id, visible_client, ia_autorisee, institutions(nom)")
    .eq("id", id)
    .maybeSingle();
  if (!data) return <Introuvable />;
  const m = data as unknown as Mission;

  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const formules = await getTranslations({ locale: LOCALE, namespace: "formules.liste" });
  const estAdmin = membre.role === "admin";
  const enCours = m.etat === "en_cours";
  const noms = await nomsDesProfils(supabase, [m.consultant_id]);
  const membres = estAdmin ? await membresAssignables(supabase) : [];
  const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  const ligne = (terme: string, valeur: React.ReactNode) => (
    <div className="grid gap-1 sm:grid-cols-[12rem_1fr]">
      <dt className="font-medium">{terme}</dt>
      <dd className="break-words">{valeur}</dd>
    </div>
  );

  return (
    <>
      <p>
        <Link href="/espace/missions" className="font-semibold text-bleu-fonce underline">
          {t("missions.retour")}
        </Link>
      </p>
      <h1 className="mt-4 font-titre text-3xl font-semibold break-words">{m.titre}</h1>
      <OngletsMission id={m.id} actif="suivi" />
      {(await searchParams).deja_convertie === "1" && (
        <p role="alert" className="mt-4 rounded-lg border-2 border-destructive bg-white p-4">
          {t("refus.deja_convertie")} {t("conversion.dejaConvertieSuite")}
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_24rem]">
        <div className="flex flex-col gap-8">
          <section aria-labelledby="titre-parcours" className="rounded-lg border border-border bg-white p-5">
            <h2 id="titre-parcours" className="text-xl font-semibold">
              {t("missions.fiche.etape")}
            </h2>
            <p className="mt-2">
              <span data-testid="etape-mission" className="font-titre text-2xl font-semibold">
                {t(`parcours.etapes.${m.etape}`)}
              </span>
            </p>
            <p className="text-sm">{t("missions.fiche.phase", { phase: t(`parcours.phases.${phaseDeLEtape(m.etape)}`) })}</p>
            <div className="mt-4">
              {enCours ? <SelecteurEtape id={m.id} etape={m.etape} desactive={false} /> : <p>{t("missions.fiche.close")}</p>}
            </div>
          </section>

          <section aria-labelledby="titre-informations-mission">
            <h2 id="titre-informations-mission" className="text-xl font-semibold">
              {t("institutions.informations")}
            </h2>
            <dl className="mt-3 flex flex-col gap-2">
              {ligne(
                t("missions.fiche.institution"),
                <Link href={`/espace/institutions/${m.institution_id}`} className="text-bleu-fonce underline">
                  {m.institutions?.nom ?? "—"}
                </Link>,
              )}
              {ligne(t("missions.fiche.formule"), m.formule ? formules(`${m.formule}.nom`) : t("missions.champs.aucuneFormule"))}
              {m.demande_id &&
                ligne(
                  t("missions.fiche.demande"),
                  <Link href={`/espace/demandes/${m.demande_id}`} className="text-bleu-fonce underline">
                    {t("missions.fiche.voirDemande")}
                  </Link>,
                )}
            </dl>
          </section>
        </div>

        <section aria-labelledby="titre-suivi-mission" className="flex flex-col gap-5 self-start rounded-lg border border-border bg-white p-5">
          <h2 id="titre-suivi-mission" className="text-xl font-semibold">
            {t("missions.fiche.suivi")}
          </h2>
          <div>
            <p className="font-medium">{t("missions.fiche.etat")}</p>
            <p>
              <span data-testid="etat-mission" className="font-semibold">
                {t(`etatsMission.${m.etat}`)}
              </span>
              {m.cloturee_le && <span className="text-sm text-muted-foreground"> {t("missions.fiche.closeLe", { date: formaterDate(m.cloturee_le) })}</span>}
            </p>
            {m.motif_cloture && <p className="mt-1 text-sm whitespace-pre-wrap">{t("missions.fiche.motif", { motif: m.motif_cloture })}</p>}
          </div>
          {estAdmin ? (
            <ConsultantMission id={m.id} consultant={m.consultant_id} membres={membres} personne={t("missions.nonAttribuee")} />
          ) : (
            <div>
              <p className="font-medium">{t("missions.fiche.consultant")}</p>
              <p>{m.consultant_id ? (noms.get(m.consultant_id) ?? "—") : t("missions.nonAttribuee")}</p>
            </div>
          )}
          <div className="border-t border-border pt-4">
            <h3 className="mb-2 text-lg font-semibold">{t("missions.fiche.dates")}</h3>
            {enCours || estAdmin ? (
              <DatesMission id={m.id} debut={m.date_debut ?? ""} fin={m.date_fin ?? ""} />
            ) : (
              <dl className="flex flex-col gap-1 text-sm">
                <div className="flex gap-2">
                  <dt className="font-medium">{t("missions.fiche.dateDebut")}</dt>
                  <dd>{m.date_debut ? formaterDate(m.date_debut) : t("journal.actions.dateVide")}</dd>
                </div>
                <div className="flex gap-2">
                  <dt className="font-medium">{t("missions.fiche.dateFin")}</dt>
                  <dd>{m.date_fin ? formaterDate(m.date_fin) : t("journal.actions.dateVide")}</dd>
                </div>
              </dl>
            )}
          </div>
          <div className="border-t border-border pt-4">
            <h3 className="mb-2 text-lg font-semibold">{t("missions.visibilite.titre")}</h3>
            <VisibiliteClient id={m.id} visible={m.visible_client} />
          </div>
          {estAdmin && (
            <div className="border-t border-border pt-4">
              <h3 className="mb-2 text-lg font-semibold">{t("missions.ia.titre")}</h3>
              <AutorisationIa id={m.id} autorisee={m.ia_autorisee} />
            </div>
          )}
          <div className="border-t border-border pt-4">
            <h3 className="mb-2 text-lg font-semibold">{enCours ? t("missions.fiche.clore") : majuscule(t(`etatsMission.${m.etat}`))}</h3>
            {enCours ? <ClotureMission id={m.id} /> : estAdmin ? <ReouvertureMission id={m.id} /> : <p className="text-sm">{t("missions.fiche.close")}</p>}
          </div>
        </section>
      </div>

      <Notes cible={{ type: "mission", id: m.id }} membre={membre} />
      <Journal portee={{ type: "mission", id: m.id }} />
    </>
  );
}
