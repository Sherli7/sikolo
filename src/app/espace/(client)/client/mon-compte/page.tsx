import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { exigerClient } from "@/lib/espace/session";
import { FormulaireMotDePasse } from "../../../(connexion)/mot-de-passe/formulaire-mot-de-passe";
import { changerMotDePasseClient } from "./actions";

export default async function PageMonCompteClient() {
  const client = await exigerClient();
  const t = await getTranslations({ locale: LOCALE, namespace: "client.monCompte" });
  return (
    <>
      <h1 className="font-titre text-3xl font-semibold">{t("titre")}</h1>
      <p className="mt-2">{client.email}</p>
      <section aria-labelledby="titre-mdp" className="mt-8 max-w-xl rounded-lg border border-border bg-white p-5">
        <h2 id="titre-mdp" className="mb-4 text-xl font-semibold">
          {t("motDePasseTitre")}
        </h2>
        <FormulaireMotDePasse action={changerMotDePasseClient} />
      </section>
    </>
  );
}
