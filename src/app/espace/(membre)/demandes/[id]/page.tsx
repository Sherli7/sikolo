import Link from "next/link";
import { Introuvable } from "@/components/espace/introuvable";
import { getTranslations } from "next-intl/server";
import { Journal } from "@/components/espace/journal";
import { Notes } from "@/components/espace/notes";
import { LOCALE } from "@/i18n/request";
import { estAPurger, transitionsPermises, type StatutDemande } from "@/lib/espace/demandes";
import { estUuid, lienMailto, formaterDate, formaterDateHeure } from "@/lib/espace/format";
import { membresAssignables, nomsDesProfils } from "@/lib/espace/profils";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { AssignationDemande, SuppressionDemande, TransitionsDemande } from "./suivi-demande";

type Demande = {
  id: string;
  institution: string;
  nom: string;
  fonction: string;
  email: string;
  telephone: string;
  besoin: string;
  pole: string | null;
  consentement_le: string;
  statut: StatutDemande;
  statut_le: string;
  assignee_a: string | null;
  mission_id: string | null;
  created_at: string;
};

export default async function FicheDemande({ params }: { params: Promise<{ id: string }> }) {
  const membre = await exigerMembre();
  const { id } = await params;
  if (!estUuid(id)) return <Introuvable />;

  const supabase = await clientServeur();
  const { data } = await supabase
    .from("demandes")
    .select("id, institution, nom, fonction, email, telephone, besoin, pole, consentement_le, statut, statut_le, assignee_a, mission_id, created_at")
    .eq("id", id)
    .maybeSingle();
  if (!data) return <Introuvable />;
  const d = data as Demande;

  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const poles = await getTranslations({ locale: LOCALE, namespace: "poles.liste" });
  const estAdmin = membre.role === "admin";
  const noms = await nomsDesProfils(supabase, [d.assignee_a]);
  const membres = estAdmin ? await membresAssignables(supabase) : [];
  const purgeable = estAPurger({ statut: d.statut, statutLe: new Date(d.statut_le) }, new Date());

  const ligne = (terme: string, valeur: React.ReactNode) => (
    <div className="grid gap-1 sm:grid-cols-[14rem_1fr]">
      <dt className="font-medium">{terme}</dt>
      <dd className="break-words">{valeur}</dd>
    </div>
  );

  return (
    <>
      <p>
        <Link href="/espace/demandes" className="font-semibold text-bleu-fonce underline">
          {t("demandes.fiche.retour")}
        </Link>
      </p>
      <h1 className="mt-4 font-titre text-3xl font-semibold break-words">{d.institution}</h1>

      <div className="mt-6 grid gap-8 lg:grid-cols-[1fr_22rem]">
        <div>
          <section aria-labelledby="titre-coordonnees">
            <h2 id="titre-coordonnees" className="text-xl font-semibold">
              {t("demandes.fiche.coordonnees")}
            </h2>
            <dl className="mt-3 flex flex-col gap-2">
              {ligne(t("demandes.fiche.nom"), d.nom)}
              {ligne(t("demandes.fiche.fonction"), d.fonction)}
              {ligne(
                t("demandes.fiche.email"),
                lienMailto(d.email) ? (
                  <a href={lienMailto(d.email)!} className="text-bleu-fonce underline">
                    {d.email}
                  </a>
                ) : (
                  d.email
                ),
              )}
              {ligne(
                t("demandes.fiche.telephone"),
                <a href={`tel:${d.telephone.replace(/[^+\d]/g, "")}`} className="text-bleu-fonce underline">
                  {d.telephone}
                </a>,
              )}
              {ligne(t("demandes.fiche.pole"), d.pole ? poles(`${d.pole}.libelle`) : t("demandes.poleNonPrecise"))}
              {ligne(t("demandes.fiche.recue"), formaterDateHeure(d.created_at))}
              {ligne(t("demandes.fiche.consentement"), formaterDateHeure(d.consentement_le))}
            </dl>
          </section>

          <section aria-labelledby="titre-besoin" className="mt-8">
            <h2 id="titre-besoin" className="text-xl font-semibold">
              {t("demandes.fiche.besoin")}
            </h2>
            <p className="mt-3 max-w-[70ch] whitespace-pre-wrap">{d.besoin}</p>
          </section>
        </div>

        <section aria-labelledby="titre-suivi" className="flex flex-col gap-5 self-start rounded-lg border border-border bg-white p-5">
          <h2 id="titre-suivi" className="text-xl font-semibold">
            {t("demandes.fiche.suivi")}
          </h2>
          <div>
            <p className="font-medium">{t("demandes.fiche.statut")}</p>
            <p>
              <span data-testid="statut-demande" className="font-semibold">
                {t(`statuts.${d.statut}`)}
              </span>{" "}
              <span className="text-sm text-muted-foreground">{t("demandes.fiche.depuis", { date: formaterDate(d.statut_le) })}</span>
            </p>
          </div>
          {estAdmin && (d.statut === "nouvelle" || d.statut === "en_qualification") && (
            <p>
              <Link href={`/espace/demandes/${d.id}/convertir`} className="inline-block rounded-lg bg-bleu-fonce px-4 py-2 font-semibold text-white">
                {t("conversion.lien")}
              </Link>
            </p>
          )}
          {d.mission_id && (
            <p>
              <Link href={`/espace/missions/${d.mission_id}`} className="font-semibold text-bleu-fonce underline">
                {t("conversion.voirMission")}
              </Link>
            </p>
          )}
          <TransitionsDemande id={d.id} statut={d.statut} transitions={transitionsPermises(d.statut)} />
          {estAdmin ? (
            <AssignationDemande id={d.id} assignee={d.assignee_a} membres={membres} personne={t("demandes.nonAssignee")} />
          ) : (
            <div>
              <p className="font-medium">{t("demandes.fiche.assignee")}</p>
              <p>{d.assignee_a ? (noms.get(d.assignee_a) ?? "—") : t("demandes.nonAssignee")}</p>
            </div>
          )}
          {estAdmin && d.statut === "sans_suite" && (
            <div className="flex flex-col gap-2 border-t border-border pt-4">
              {purgeable && <p className="text-sm">{t("demandes.fiche.aPurger")}</p>}
              <SuppressionDemande id={d.id} />
            </div>
          )}
        </section>
      </div>

      <Notes cible={{ type: "demande", id: d.id }} membre={membre} />
      <Journal portee={{ type: "demande", id: d.id }} />
    </>
  );
}
