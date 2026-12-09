import Link from "next/link";
import { Introuvable } from "@/components/espace/introuvable";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { estUuid } from "@/lib/espace/format";
import { membresAssignables } from "@/lib/espace/profils";
import { exigerAdmin } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { FormulaireConversion } from "./formulaire-conversion";

/** Échappe les jokers de LIKE pour une comparaison exacte (insensible à la casse). */
const exact = (s: string) => s.replace(/[\%_]/g, (c) => `\${c}`);

export default async function ConvertirDemande({ params }: { params: Promise<{ id: string }> }) {
  await exigerAdmin();
  const { id } = await params;
  if (!estUuid(id)) return <Introuvable />;
  const supabase = await clientServeur();
  const { data: d } = await supabase.from("demandes").select("id, institution, nom, fonction, pole, statut, assignee_a, mission_id").eq("id", id).maybeSingle();
  if (!d) return <Introuvable />;
  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const poles = await getTranslations({ locale: LOCALE, namespace: "poles.liste" });

  const retour = (
    <p>
      <Link href={`/espace/demandes/${d.id}`} className="font-semibold text-bleu-fonce underline">
        {t("demandes.fiche.retour")}
      </Link>
    </p>
  );

  if (d.statut !== "nouvelle" && d.statut !== "en_qualification") {
    return (
      <>
        {retour}
        <h1 className="mt-4 font-titre text-3xl font-semibold">{t("conversion.titre")}</h1>
        <p className="mt-3">{t("conversion.impossible")}</p>
        {d.mission_id && (
          <p className="mt-3">
            <Link href={`/espace/missions/${d.mission_id}`} className="font-semibold text-bleu-fonce underline">
              {t("conversion.voirMission")}
            </Link>
          </p>
        )}
      </>
    );
  }

  const [{ data: memes }, membres] = await Promise.all([
    supabase.from("institutions").select("id, nom").ilike("nom", exact(d.institution.trim())).limit(1),
    membresAssignables(supabase),
  ]);

  return (
    <>
      {retour}
      <h1 className="mt-4 font-titre text-3xl font-semibold">{t("conversion.titre")}</h1>
      <p className="mt-3 max-w-[70ch]">{t("conversion.intro")}</p>
      <div className="mt-6 max-w-3xl rounded-lg border border-border bg-white p-5">
        <FormulaireConversion
          demande={d.id}
          existante={memes?.[0] ?? null}
          nomInstitution={d.institution}
          personne={{ nom: d.nom, fonction: d.fonction }}
          titre={d.pole ? poles(`${d.pole}.libelle`) : d.institution}
          consultant={d.assignee_a}
          membres={membres}
        />
      </div>
    </>
  );
}
