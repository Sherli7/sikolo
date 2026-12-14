"use client";

import { useActionState, useEffect, useEffectEvent } from "react";
import { useTranslations } from "next-intl";
import { Retour } from "@/components/espace/audit-commun";
import { ChampTexte, ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { enregistrerAction } from "@/lib/audit/actions-plan";
import { STATUTS_ACTION, type ActionListee } from "@/lib/audit/plan-action";
import { ETAT_REPOS } from "@/lib/espace/etat";

export type RecommandationAChoisir = { id: string; intitule: string };

const ORDRE = ["recommandation_id", "intitule", "responsable", "echeance", "indicateur", "statut"];
const SELECT = "mt-2 h-11 w-full rounded-md border border-input bg-white px-3 text-base";

type Props = {
  prefixe: string;
  /** Création : liste des recommandations (ordre du classement) et présélection. */
  recommandations?: RecommandationAChoisir[];
  preselection?: string;
  /** Modification : l'action existante. */
  action?: ActionListee;
  onFini?: (message: string) => void;
  onAnnuler?: () => void;
};

/** Saisie d'une action : recommandation (à la création), intitulé, responsable, échéance, indicateur, statut (à la modification). */
export function FormulaireAction({ prefixe, recommandations, preselection, action, onFini, onAnnuler }: Props) {
  const t = useTranslations("espace.planAction");
  const erreurs = useTranslations("espace.erreurs.action");
  const [etat, envoyer, enCours] = useActionState(enregistrerAction, ETAT_REPOS);

  const termine = useEffectEvent((message: string) => onFini?.(message));
  useEffect(() => {
    if (etat.statut === "succes") termine(etat.message ?? "enregistree");
  }, [etat]);

  const v = etat.valeurs ?? {
    recommandation_id: preselection ?? "",
    intitule: action?.intitule ?? "",
    responsable: action?.responsable ?? "",
    echeance: action?.echeance ?? "",
    indicateur: action?.indicateur ?? "",
    statut: action?.statut ?? "a_faire",
  };

  const choix = (nom: "recommandation_id" | "statut", options: { valeur: string; libelle: string }[]) => {
    const erreur = etat.erreurs?.[nom];
    return (
      <div>
        <label htmlFor={`${prefixe}champ-${nom}`} className="text-base font-medium">
          {t(`champs.${nom}`)}
        </label>
        <select
          id={`${prefixe}champ-${nom}`}
          name={nom}
          defaultValue={v[nom]}
          aria-invalid={erreur ? true : undefined}
          aria-describedby={erreur ? `${prefixe}erreur-${nom}` : undefined}
          className={SELECT}
        >
          {options.map((o) => (
            <option key={o.valeur} value={o.valeur}>
              {o.libelle}
            </option>
          ))}
        </select>
        {erreur && (
          <p id={`${prefixe}erreur-${nom}`} className="mt-1 text-sm text-destructive">
            {erreurs(nom)}
          </p>
        )}
      </div>
    );
  };

  return (
    <form action={envoyer} noValidate className="flex flex-col gap-4">
      {action && <input type="hidden" name="id" value={action.id} />}
      <ResumeErreurs etat={etat} formulaire="action" ordre={ORDRE} prefixe={prefixe} />
      {recommandations && choix("recommandation_id", recommandations.map((r) => ({ valeur: r.id, libelle: r.intitule })))}
      <ChampTexte nom="intitule" libelle={t("champs.intitule")} etat={etat} formulaire="action" prefixe={prefixe} defaultValue={v.intitule} maxLength={300} />
      <div className="grid gap-4 sm:grid-cols-2">
        <ChampTexte nom="responsable" libelle={t("champs.responsable")} aide={t("champs.responsableAide")} etat={etat} formulaire="action" prefixe={prefixe} defaultValue={v.responsable} maxLength={200} />
        <ChampTexte nom="echeance" type="date" libelle={t("champs.echeance")} etat={etat} formulaire="action" prefixe={prefixe} defaultValue={v.echeance} />
      </div>
      <ChampTexte nom="indicateur" libelle={t("champs.indicateur")} aide={t("champs.indicateurAide")} etat={etat} formulaire="action" prefixe={prefixe} defaultValue={v.indicateur} maxLength={500} />
      {action && choix("statut", STATUTS_ACTION.map((s) => ({ valeur: s, libelle: t(`statuts.${s}`) })))}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={enCours}>
          {action ? t("enregistrer") : t("ajouter")}
        </Button>
        {onAnnuler && (
          <Button type="button" variant="outline" onClick={onAnnuler}>
            {t("annuler")}
          </Button>
        )}
      </div>
      <Retour etat={etat} succes={etat.statut === "succes" && etat.message ? t(`messages.${etat.message}`) : undefined} />
    </form>
  );
}
