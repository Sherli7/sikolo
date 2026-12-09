"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { ChampTexte, ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";
import { definirMotDePasse } from "./actions";

type ActionMotDePasse = (etat: EtatAction, formData: FormData) => Promise<EtatAction>;

export function FormulaireMotDePasse({ action = definirMotDePasse }: { action?: ActionMotDePasse }) {
  const t = useTranslations("espace.motDePasse");
  const enregistre = useTranslations("espace.monCompte")("motDePasseEnregistre");
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(action, ETAT_REPOS);
  return (
    <form key={JSON.stringify(etat)} action={envoyer} noValidate className="space-y-6">
      {etat.statut === "succes" && (
        <p role="status" className="rounded-lg border-2 border-bleu bg-white p-4">
          {enregistre}
        </p>
      )}
      <ResumeErreurs etat={etat} formulaire="motDePasse" ordre={["motDePasse", "confirmation"]} messageGlobal={etat.message ? t(etat.message) : undefined} />
      <ChampTexte nom="motDePasse" libelle={t("nouveau")} aide={t("intro", { min: 10 })} type="password" autoComplete="new-password" required etat={etat} formulaire="motDePasse" />
      <ChampTexte nom="confirmation" libelle={t("confirmation")} type="password" autoComplete="new-password" required etat={etat} formulaire="motDePasse" />
      <Button type="submit" size="lg" disabled={enCours}>
        {enCours ? t("envoiEnCours") : t("envoyer")}
      </Button>
    </form>
  );
}
