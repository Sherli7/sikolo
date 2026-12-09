import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { membresAssignables } from "@/lib/espace/profils";
import { exigerAdmin } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { FormulaireMission } from "../formulaire-mission";

export default async function NouvelleMission() {
  await exigerAdmin();
  const t = await getTranslations({ locale: LOCALE, namespace: "espace" });
  const supabase = await clientServeur();
  const [{ data: institutions }, membres] = await Promise.all([supabase.from("institutions").select("id, nom").order("nom"), membresAssignables(supabase)]);
  return (
    <>
      <p>
        <Link href="/espace/missions" className="font-semibold text-bleu-fonce underline">
          {t("missions.retour")}
        </Link>
      </p>
      <h1 className="mt-4 font-titre text-3xl font-semibold">{t("missions.creationTitre")}</h1>
      <p className="mt-3">{t("missions.creationIntro")}</p>
      <div className="mt-6 max-w-2xl rounded-lg border border-border bg-white p-5">
        {institutions?.length ? (
          <FormulaireMission institutions={institutions} membres={membres} />
        ) : (
          <p>
            <Link href="/espace/institutions/nouvelle" className="font-semibold text-bleu-fonce underline">
              {t("missions.aucuneInstitution")}
            </Link>
          </p>
        )}
      </div>
    </>
  );
}
