"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";
import { agirSurCompte, type Operation } from "./actions";
import { useMessageCompte } from "./message-compte";

type Props = {
  id: string;
  nom: string;
  role: "admin" | "consultant" | "client";
  actif: boolean;
  enAttente: boolean;
};

/** Boutons d'une ligne de la liste des comptes, avec retour annoncé (alerte ou statut). */
export function ActionsCompte({ id, nom, role, actif, enAttente }: Props) {
  const t = useTranslations("espace.utilisateurs");
  const messageCompte = useMessageCompte();
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(
    agirSurCompte,
    ETAT_REPOS,
  );

  const bouton = (
    operation: Operation,
    libelle: string,
    confirmer?: string,
  ) => (
    <Button
      type="submit"
      name="operation"
      value={operation}
      variant="outline"
      size="sm"
      disabled={enCours}
      aria-describedby={`compte-${id}`}
      onClick={(e) => {
        if (confirmer && !window.confirm(confirmer)) e.preventDefault();
      }}
    >
      {libelle}
    </Button>
  );

  return (
    <form action={envoyer} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <span id={`compte-${id}`} className="sr-only">
        {nom}
      </span>
      <div className="flex flex-wrap gap-2">
        {actif
          ? bouton(
              "desactiver",
              t("actions.desactiver"),
              t("actions.confirmerDesactivation"),
            )
          : bouton("reactiver", t("actions.reactiver"))}
        {role === "consultant" &&
          bouton("role_admin", t("actions.passerAdmin"))}
        {role === "admin" &&
          bouton("role_consultant", t("actions.passerConsultant"))}
        {enAttente && actif && bouton("renvoyer", t("actions.renvoyer"))}
      </div>
      {etat.statut === "erreur" && (
        <p role="alert" className="text-sm text-destructive">
          {messageCompte(etat.message)}
        </p>
      )}
      {etat.statut === "succes" && etat.message && (
        <p role="status" className="text-sm">
          {t(`succes.${etat.message}`)}
        </p>
      )}
    </form>
  );
}
