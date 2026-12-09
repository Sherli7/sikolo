import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { exigerMembre } from "@/lib/espace/session";
import { FormulaireMotDePasse } from "../../(connexion)/mot-de-passe/formulaire-mot-de-passe";
import { changerMotDePasse } from "./actions";
import { FormulaireNom } from "./formulaire-nom";

export default async function PageMonCompte() {
  const membre = await exigerMembre();
  const t = await getTranslations({ locale: LOCALE, namespace: "espace.monCompte" });
  return (
    <>
      <h1 className="font-titre text-3xl font-semibold">{t("titre")}</h1>
      <p className="mt-2">{membre.email}</p>
      <section aria-labelledby="titre-nom" className="mt-8 max-w-xl rounded-lg border border-border bg-white p-5">
        <h2 id="titre-nom" className="mb-4 text-xl font-semibold">
          {t("nomTitre")}
        </h2>
        <FormulaireNom nom={membre.nom} />
      </section>
      <section aria-labelledby="titre-mdp" className="mt-8 max-w-xl rounded-lg border border-border bg-white p-5">
        <h2 id="titre-mdp" className="mb-4 text-xl font-semibold">
          {t("motDePasseTitre")}
        </h2>
        <FormulaireMotDePasse action={changerMotDePasse} />
      </section>
    </>
  );
}
