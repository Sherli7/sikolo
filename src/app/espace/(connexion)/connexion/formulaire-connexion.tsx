"use client";

import { useActionState } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { ChampTexte, ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";
import { seConnecter } from "./actions";

export function FormulaireConnexion() {
  const t = useTranslations("espace.connexion");
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(seConnecter, ETAT_REPOS);
  return (
    <form key={JSON.stringify(etat)} action={envoyer} noValidate className="space-y-6">
      <ResumeErreurs etat={etat} formulaire="connexion" ordre={["email", "motDePasse"]} messageGlobal={etat.message ? t(etat.message) : undefined} />
      <ChampTexte nom="email" libelle={t("email")} type="email" autoComplete="username" required etat={etat} formulaire="connexion" />
      <ChampTexte nom="motDePasse" libelle={t("motDePasse")} type="password" autoComplete="current-password" required etat={etat} formulaire="connexion" defaultValue="" />
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Button type="submit" size="lg" disabled={enCours}>
          {enCours ? t("envoiEnCours") : t("envoyer")}
        </Button>
        <Link href="/espace/mot-de-passe-oublie" className="text-bleu-fonce underline underline-offset-4">
          {t("oubli")}
        </Link>
      </div>
    </form>
  );
}
