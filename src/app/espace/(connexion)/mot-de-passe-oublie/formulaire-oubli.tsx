"use client";

import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { ChampTexte, ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";
import { demanderReinitialisation } from "./actions";

export function FormulaireOubli() {
  const t = useTranslations("espace.oubli");
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(demanderReinitialisation, ETAT_REPOS);
  const confirmation = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (etat.statut === "succes") confirmation.current?.focus();
  }, [etat]);

  if (etat.statut === "succes") {
    return (
      <p ref={confirmation} tabIndex={-1} role="status" className="rounded-lg border-2 border-bleu bg-white p-5 outline-none">
        {t("confirmation")}
      </p>
    );
  }
  return (
    <form key={JSON.stringify(etat)} action={envoyer} noValidate className="space-y-6">
      <ResumeErreurs etat={etat} formulaire="oubli" ordre={["email"]} />
      <ChampTexte nom="email" libelle={t("email")} type="email" autoComplete="email" required etat={etat} formulaire="oubli" />
      <Button type="submit" size="lg" disabled={enCours}>
        {enCours ? t("envoiEnCours") : t("envoyer")}
      </Button>
    </form>
  );
}
