"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { ChampTexte, ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";
import { FORMULES, TYPES_INSTITUTION } from "@/lib/espace/parcours";
import { ChampChoix } from "../../../missions/formulaire-mission";
import { convertir } from "./actions";

type Props = {
  demande: string;
  existante: { id: string; nom: string } | null;
  nomInstitution: string;
  personne: { nom: string; fonction: string };
  titre: string;
  consultant: string | null;
  membres: { id: string; nom: string }[];
};

export function FormulaireConversion({ demande, existante, nomInstitution, personne, titre, consultant, membres }: Props) {
  const t = useTranslations("espace");
  const formules = useTranslations("formules.liste");
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(convertir, ETAT_REPOS);
  const v = etat.valeurs ?? {};
  const [mode, setMode] = useState<"existante" | "nouvelle">((v.institution_mode as "existante" | "nouvelle") || (existante ? "existante" : "nouvelle"));

  return (
    <form action={envoyer} noValidate className="space-y-8">
      <input type="hidden" name="demande" value={demande} />
      <ResumeErreurs
        etat={etat}
        formulaire="conversion"
        ordre={["institution_id", "nouvelle_nom", "nouvelle_type", "nouvelle_ville", "titre", "formule", "consultant_id"]}
        messageGlobal={etat.message ? t(`refus.${etat.message}`) : undefined}
      />

      <fieldset className="space-y-4">
        <legend className="text-xl font-semibold">{t("conversion.institutionTitre")}</legend>
        {existante && (
          <div className="flex items-center gap-2">
            <input
              id="mode-existante"
              type="radio"
              name="institution_mode"
              value="existante"
              checked={mode === "existante"}
              onChange={() => setMode("existante")}
              className="size-5"
            />
            <label htmlFor="mode-existante">{t("conversion.existante", { nom: existante.nom })}</label>
            <input type="hidden" name="institution_id" value={existante.id} />
          </div>
        )}
        <div className="flex items-center gap-2">
          <input id="mode-nouvelle" type="radio" name="institution_mode" value="nouvelle" checked={mode === "nouvelle"} onChange={() => setMode("nouvelle")} className="size-5" />
          <label htmlFor="mode-nouvelle">{t("conversion.nouvelle")}</label>
        </div>
        {mode === "nouvelle" && (
          <div className="grid gap-4 md:grid-cols-3">
            <ChampTexte nom="nouvelle_nom" libelle={t("conversion.nouvelleNom")} etat={etat} formulaire="conversion" defaultValue={v.nouvelle_nom || nomInstitution} />
            <ChampChoix
              nom="nouvelle_type"
              libelle={t("conversion.nouvelleType")}
              options={TYPES_INSTITUTION.map((ty) => ({ valeur: ty, libelle: t(`typesInstitution.${ty}`) }))}
              etat={etat}
              formulaire="conversion"
              defaut="universite"
            />
            <ChampTexte nom="nouvelle_ville" libelle={t("conversion.nouvelleVille")} etat={etat} formulaire="conversion" defaultValue={v.nouvelle_ville ?? ""} />
          </div>
        )}
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-xl font-semibold">{t("conversion.contactTitre")}</legend>
        <div className="flex items-center gap-2">
          <input id="champ-ajouter_contact" type="checkbox" name="ajouter_contact" defaultChecked={etat.valeurs ? v.ajouter_contact === "on" : true} className="size-5" />
          <label htmlFor="champ-ajouter_contact">{t("conversion.ajouterContact", personne)}</label>
        </div>
      </fieldset>

      <fieldset className="space-y-4">
        <legend className="text-xl font-semibold">{t("conversion.missionTitre")}</legend>
        <ChampTexte nom="titre" libelle={t("missions.champs.titre")} required etat={etat} formulaire="conversion" defaultValue={v.titre || titre} />
        <div className="grid gap-4 md:grid-cols-2">
          <ChampChoix
            nom="formule"
            libelle={t("missions.champs.formule")}
            vide={t("missions.champs.aucuneFormule")}
            options={FORMULES.map((f) => ({ valeur: f, libelle: formules(`${f}.nom`) }))}
            etat={etat}
            formulaire="conversion"
          />
          <ChampChoix
            nom="consultant_id"
            libelle={t("missions.champs.consultant")}
            vide={t("missions.champs.personne")}
            options={membres.map((m) => ({ valeur: m.id, libelle: m.nom }))}
            etat={etat}
            formulaire="conversion"
            defaut={consultant ?? ""}
          />
        </div>
      </fieldset>

      <Button type="submit" size="lg" disabled={enCours}>
        {t("conversion.convertir")}
      </Button>
    </form>
  );
}
