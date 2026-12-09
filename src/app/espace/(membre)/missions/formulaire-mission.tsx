"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { ChampTexte, ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { creerMission } from "@/lib/espace/actions-missions";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";
import { FORMULES } from "@/lib/espace/parcours";

type Option = { id: string; nom: string };

/** Liste déroulante avec libellé et erreur reliés. */
export function ChampChoix({
  nom,
  libelle,
  options,
  vide,
  etat,
  formulaire,
  defaut,
}: {
  nom: string;
  libelle: string;
  options: { valeur: string; libelle: string }[];
  vide?: string;
  etat: EtatAction;
  formulaire: string;
  defaut?: string;
}) {
  const t = useTranslations("espace.erreurs");
  const erreur = etat.erreurs?.[nom];
  return (
    <div>
      <Label htmlFor={`champ-${nom}`} className="text-base">
        {libelle}
      </Label>
      <select
        id={`champ-${nom}`}
        name={nom}
        defaultValue={etat.valeurs?.[nom] ?? defaut ?? ""}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={erreur ? `erreur-${nom}` : undefined}
        className="mt-2 h-11 w-full rounded-md border border-input bg-white px-3 text-base"
      >
        {vide !== undefined && <option value="">{vide}</option>}
        {options.map((o) => (
          <option key={o.valeur} value={o.valeur}>
            {o.libelle}
          </option>
        ))}
      </select>
      {erreur && (
        <p id={`erreur-${nom}`} className="mt-1 text-sm text-destructive">
          {t(`${formulaire}.${erreur}`)}
        </p>
      )}
    </div>
  );
}

export function FormulaireMission({ institutions, membres }: { institutions: Option[]; membres: Option[] }) {
  const t = useTranslations("espace.missions");
  const refus = useTranslations("espace.refus");
  const formules = useTranslations("formules.liste");
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(creerMission, ETAT_REPOS);
  return (
    <form key={JSON.stringify(etat)} action={envoyer} noValidate className="space-y-5">
      <ResumeErreurs etat={etat} formulaire="mission" ordre={["institution_id", "titre", "formule", "consultant_id"]} />
      <ChampChoix
        nom="institution_id"
        libelle={t("champs.institution")}
        vide=""
        options={institutions.map((i) => ({ valeur: i.id, libelle: i.nom }))}
        etat={etat}
        formulaire="mission"
      />
      <ChampTexte nom="titre" libelle={t("champs.titre")} required etat={etat} formulaire="mission" />
      <ChampChoix
        nom="formule"
        libelle={t("champs.formule")}
        vide={t("champs.aucuneFormule")}
        options={FORMULES.map((f) => ({ valeur: f, libelle: formules(`${f}.nom`) }))}
        etat={etat}
        formulaire="mission"
      />
      <ChampChoix
        nom="consultant_id"
        libelle={t("champs.consultant")}
        vide={t("champs.personne")}
        options={membres.map((m) => ({ valeur: m.id, libelle: m.nom }))}
        etat={etat}
        formulaire="mission"
      />
      {etat.statut === "erreur" && !etat.erreurs && (
        <p role="alert" className="text-sm text-destructive">
          {refus(etat.message ?? "serveur")}
        </p>
      )}
      <Button type="submit" disabled={enCours}>
        {t("creer")}
      </Button>
    </form>
  );
}
