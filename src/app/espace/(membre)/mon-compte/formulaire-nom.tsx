"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { ChampTexte, ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";
import { renommer } from "./actions";

export function FormulaireNom({ nom }: { nom: string }) {
  const t = useTranslations("espace.monCompte");
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(renommer, ETAT_REPOS);
  return (
    <form key={JSON.stringify(etat)} action={envoyer} noValidate className="space-y-5">
      {etat.statut === "succes" && (
        <p role="status" className="rounded-lg border-2 border-bleu bg-white p-4">
          {t("nomEnregistre")}
        </p>
      )}
      <ResumeErreurs etat={etat} formulaire="monCompte" ordre={["nom"]} messageGlobal={etat.message ? t(etat.message) : undefined} />
      <ChampTexte nom="nom" libelle={t("nom")} autoComplete="name" required etat={etat} formulaire="monCompte" defaultValue={etat.valeurs?.nom ?? nom} />
      <Button type="submit" disabled={enCours}>
        {t("enregistrerNom")}
      </Button>
    </form>
  );
}
