import { getTranslations } from "next-intl/server";
import { Journal } from "@/components/espace/journal";
import { LOCALE } from "@/i18n/request";
import { exigerAdmin } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import {
  FormulaireAffichage,
  FormulaireCoordonnees,
  FormulairePrestation,
  FormulaireReseau,
  FormulaireTarif,
  RetraitPrestation,
  SuppressionReseau,
} from "./formulaires";

type Tarif = { id: string; formule: string | null; prestation: string | null; montant_min: number | null; montant_max: number | null; unite: string; note: string | null; ordre: number };
type Reseau = { id: string; plateforme: string; url: string; ordre: number; actif: boolean };

export default async function PageParametres() {
  await exigerAdmin();
  const t = await getTranslations({ locale: LOCALE, namespace: "espace.parametres" });
  const formules = await getTranslations({ locale: LOCALE, namespace: "formules.liste" });
  const supabase = await clientServeur();
  const [{ data: parametres }, { data: tarifsBruts }, { data: reseauxBruts }] = await Promise.all([
    supabase.from("parametres_site").select("email_contact, telephone, adresse, afficher_tarifs").eq("id", 1).single(),
    supabase.from("tarifs").select("id, formule, prestation, montant_min, montant_max, unite, note, ordre").order("ordre"),
    supabase.from("reseaux_sociaux").select("id, plateforme, url, ordre, actif").order("ordre"),
  ]);
  const tarifs = (tarifsBruts ?? []) as Tarif[];
  const reseaux = (reseauxBruts ?? []) as Reseau[];
  const carte = "mt-4 rounded-lg border border-border bg-white p-5";

  return (
    <>
      <h1 className="font-titre text-3xl font-semibold">{t("titre")}</h1>
      <p className="mt-3 max-w-[70ch]">{t("intro")}</p>

      <section aria-labelledby="titre-coordonnees-agence" className="mt-8">
        <h2 id="titre-coordonnees-agence" className="text-xl font-semibold">
          {t("coordonnees.titre")}
        </h2>
        <p className="mt-1 max-w-[70ch] text-sm">{t("coordonnees.intro")}</p>
        <div className={`${carte} max-w-3xl`}>
          <FormulaireCoordonnees initiales={{ email_contact: parametres?.email_contact ?? "", telephone: parametres?.telephone ?? "", adresse: parametres?.adresse ?? "" }} />
        </div>
      </section>

      <section aria-labelledby="titre-affichage" className="mt-10">
        <h2 id="titre-affichage" className="text-xl font-semibold">
          {t("affichage.titre")}
        </h2>
        <p className="mt-1 max-w-[70ch] text-sm">{t("affichage.intro")}</p>
        <div className={`${carte} max-w-3xl`}>
          <FormulaireAffichage afficher={parametres?.afficher_tarifs ?? false} />
        </div>
      </section>

      <section aria-labelledby="titre-tarifs" className="mt-10">
        <h2 id="titre-tarifs" className="text-xl font-semibold">
          {t("tarifs.titre")}
        </h2>
        <p className="mt-1 max-w-[70ch] text-sm">{t("tarifs.intro")}</p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {tarifs
            .filter((x) => x.formule)
            .map((x) => (
              <div key={x.id} className="rounded-lg border border-border bg-white p-5">
                <FormulaireTarif tarif={x} nom={formules(`${x.formule}.nom`)} />
              </div>
            ))}
        </div>
      </section>

      <section aria-labelledby="titre-prestations" className="mt-10">
        <h2 id="titre-prestations" className="text-xl font-semibold">
          {t("prestations.titre")}
        </h2>
        <p className="mt-1 max-w-[70ch] text-sm">{t("prestations.intro")}</p>
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {tarifs
            .filter((x) => x.prestation)
            .map((x) => (
              <div key={x.id} className="flex flex-col gap-3 rounded-lg border border-border bg-white p-5">
                <FormulaireTarif tarif={x} nom={x.prestation!} />
                <RetraitPrestation id={x.id} nom={x.prestation!} />
              </div>
            ))}
        </div>
        <div className={`${carte} max-w-3xl`}>
          <h3 className="mb-3 text-lg font-semibold">{t("prestations.ajouterTitre")}</h3>
          <FormulairePrestation />
        </div>
      </section>

      <section aria-labelledby="titre-reseaux" className="mt-10">
        <h2 id="titre-reseaux" className="text-xl font-semibold">
          {t("reseaux.titre")}
        </h2>
        <p className="mt-1 max-w-[70ch] text-sm">{t("reseaux.intro")}</p>
        {reseaux.length === 0 ? (
          <p className="mt-3">{t("reseaux.aucun")}</p>
        ) : (
          <ul className="mt-4 flex flex-col gap-4">
            {reseaux.map((r) => (
              <li key={r.id} className="flex flex-col gap-3 rounded-lg border border-border bg-white p-5">
                <FormulaireReseau reseau={r} titre={r.plateforme} />
                <SuppressionReseau id={r.id} nom={r.plateforme} />
              </li>
            ))}
          </ul>
        )}
        <div className={`${carte} max-w-3xl`}>
          <h3 className="mb-3 text-lg font-semibold">{t("reseaux.ajouterTitre")}</h3>
          <FormulaireReseau titre={t("reseaux.ajouterTitre")} />
        </div>
      </section>

      <Journal portee={{ type: "admin" }} />
    </>
  );
}
