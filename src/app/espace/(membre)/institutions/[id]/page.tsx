import Link from "next/link";
import { Introuvable } from "@/components/espace/introuvable";
import { getTranslations } from "next-intl/server";
import { Journal } from "@/components/espace/journal";
import { Notes } from "@/components/espace/notes";
import { LOCALE } from "@/i18n/request";
import { estUuid, lienMailto } from "@/lib/espace/format";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { FormulaireContact, FormulaireInstitution, SuppressionContact, type ValeursInstitution } from "../formulaires";

type Institution = ValeursInstitution & { id: string };
type Contact = { id: string; nom: string; fonction: string; email: string; telephone: string; est_decideur: boolean };
type Mission = { id: string; titre: string; etape: number; etat: string };

export default async function FicheInstitution({ params }: { params: Promise<{ id: string }> }) {
  const membre = await exigerMembre();
  const { id } = await params;
  if (!estUuid(id)) return <Introuvable />;

  const supabase = await clientServeur();
  const { data } = await supabase.from("institutions").select("id, nom, sigle, type, ville, pays, site_web").eq("id", id).maybeSingle();
  if (!data) return <Introuvable />;
  const institution = data as Institution;
  const estAdmin = membre.role === "admin";
  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });

  const [{ data: contactsBruts }, { data: missionsBrutes }] = await Promise.all([
    supabase.from("contacts_institution").select("id, nom, fonction, email, telephone, est_decideur").eq("institution_id", id).order("est_decideur", { ascending: false }).order("nom"),
    supabase.from("missions").select("id, titre, etape, etat").eq("institution_id", id).order("created_at", { ascending: false }),
  ]);
  const contacts = (contactsBruts ?? []) as Contact[];
  const missions = (missionsBrutes ?? []) as Mission[];

  const ligne = (terme: string, valeur: React.ReactNode) => (
    <div className="grid gap-1 sm:grid-cols-[10rem_1fr]">
      <dt className="font-medium">{terme}</dt>
      <dd className="break-words">{valeur}</dd>
    </div>
  );

  return (
    <>
      <p>
        <Link href="/espace/institutions" className="font-semibold text-bleu-fonce underline">
          {t("institutions.retour")}
        </Link>
      </p>
      <h1 className="mt-4 font-titre text-3xl font-semibold break-words">{institution.nom}</h1>

      <section aria-labelledby="titre-informations" className="mt-6">
        <h2 id="titre-informations" className="text-xl font-semibold">
          {estAdmin ? t("institutions.modifierTitre") : t("institutions.informations")}
        </h2>
        {estAdmin ? (
          <div className="mt-4 max-w-3xl rounded-lg border border-border bg-white p-5">
            <FormulaireInstitution id={institution.id} initiales={institution} />
          </div>
        ) : (
          <dl className="mt-3 flex flex-col gap-2">
            {institution.sigle && ligne(t("institutions.champs.sigle"), institution.sigle)}
            {ligne(t("institutions.colonnes.type"), t(`typesInstitution.${institution.type}`))}
            {ligne(t("institutions.colonnes.ville"), institution.ville || "—")}
            {ligne(t("institutions.colonnes.pays"), institution.pays)}
            {ligne(
              t("institutions.champs.site_web"),
              institution.site_web ? (
                <a href={institution.site_web} className="text-bleu-fonce underline" rel="noopener noreferrer" target="_blank">
                  {institution.site_web}
                </a>
              ) : (
                t("institutions.aucunSite")
              ),
            )}
          </dl>
        )}
      </section>

      <section aria-labelledby="titre-contacts" className="mt-10">
        <h2 id="titre-contacts" className="text-xl font-semibold">
          {t("institutions.contacts.titre")}
        </h2>
        {contacts.length === 0 ? (
          <p className="mt-3">{t("institutions.contacts.aucun")}</p>
        ) : (
          <ul aria-label={t("institutions.contacts.liste")} className="mt-4 grid gap-4 md:grid-cols-2">
            {contacts.map((c) => (
              <li key={c.id} className="rounded-lg border border-border bg-white p-4">
                <p className="font-semibold">
                  {c.nom}
                  {c.est_decideur && <span className="ml-2 rounded bg-bleu-fonce px-2 py-0.5 text-xs font-semibold text-white">{t("institutions.contacts.decideur")}</span>}
                </p>
                {c.fonction && <p>{c.fonction}</p>}
                {c.email && (
                  <p className="break-all">
                    {lienMailto(c.email) ? (
                      <a href={lienMailto(c.email)!} className="text-bleu-fonce underline">
                        {c.email}
                      </a>
                    ) : (
                      c.email
                    )}
                  </p>
                )}
                {c.telephone && (
                  <p>
                    <a href={`tel:${c.telephone.replace(/[^+\d]/g, "")}`} className="text-bleu-fonce underline">
                      {c.telephone}
                    </a>
                  </p>
                )}
                {estAdmin && (
                  <div className="mt-3 flex flex-col gap-2">
                    <details>
                      <summary className="cursor-pointer text-sm font-semibold text-bleu-fonce underline">{t("institutions.contacts.modifier")}</summary>
                      <div className="mt-3">
                        <FormulaireContact id={c.id} initiales={c} titre={t("institutions.contacts.modifierTitre", { nom: c.nom })} />
                      </div>
                    </details>
                    <SuppressionContact id={c.id} nom={c.nom} />
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
        {estAdmin && (
          <div className="mt-6 max-w-3xl rounded-lg border border-border bg-white p-5">
            <h3 className="mb-4 text-lg font-semibold">{t("institutions.contacts.ajouterTitre")}</h3>
            <FormulaireContact institutionId={institution.id} titre={t("institutions.contacts.ajouterTitre")} />
          </div>
        )}
      </section>

      <section aria-labelledby="titre-missions-institution" className="mt-10">
        <h2 id="titre-missions-institution" className="text-xl font-semibold">
          {t("institutions.missions.titre")}
        </h2>
        {missions.length === 0 ? (
          <p className="mt-3">{t("institutions.missions.aucune")}</p>
        ) : (
          <ul className="mt-3 divide-y divide-border rounded-lg border border-border bg-white">
            {missions.map((m) => (
              <li key={m.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 p-3">
                <Link href={`/espace/missions/${m.id}`} className="font-medium text-bleu-fonce underline">
                  {m.titre}
                </Link>
                <span className="text-sm">{t(`parcours.etapes.${m.etape}`)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Notes cible={{ type: "institution", id: institution.id }} membre={membre} />
      <Journal portee={{ type: "institution", id: institution.id }} />
    </>
  );
}
