"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useAnnonce } from "@/components/espace/annonce";
import { Retour } from "@/components/espace/audit-commun";
import { ChampTexte, ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { enregistrerRecommandation } from "@/lib/audit/actions-recommandations";
import { NIVEAUX, type Nature, type Niveau } from "@/lib/audit/constantes";
import { extrait, NIVEAUX_EFFET, type RecommandationListee } from "@/lib/audit/recommandations";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";
import { formaterDate } from "@/lib/espace/format";

export type ObservationACocher = { id: string; niveau: Niveau; observe_le: string; nature: Nature; constat: string };

const ORDRE = ["intitule", "description", "effet_attendu", "effort", "observations"];

type Props = {
  missionId: string;
  recommandation?: RecommandationListee;
  observations: ObservationACocher[];
  prefixe: string;
  onFini: (message: string) => void;
  onAnnuler: () => void;
};

/** Saisie d'une recommandation : intitulé, description, effet, effort, dépendance à la direction, constats qui la fondent. */
export function FormulaireRecommandation({ missionId, recommandation, observations, prefixe, onFini, onAnnuler }: Props) {
  const t = useTranslations("espace.recommandations");
  const tAudit = useTranslations("espace.audit");
  const erreurs = useTranslations("espace.erreurs.recommandation");
  // Rappel appelé dès la réponse : si la recommandation change de groupe, ce formulaire disparaît avec sa carte
  // avant qu'un effet ait pu le faire.
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(async (precedent, donnees) => {
    const resultat = await enregistrerRecommandation(precedent, donnees);
    if (resultat.statut === "succes") onFini(resultat.message ?? "enregistree");
    return resultat;
  }, ETAT_REPOS);
  const formulaire = useRef<HTMLFormElement>(null);
  useEffect(() => {
    formulaire.current?.querySelector<HTMLInputElement>(`#${CSS.escape(`${prefixe}champ-intitule`)}`)?.focus();
  }, [prefixe]);

  const v = etat.valeurs ?? {
    intitule: recommandation?.intitule ?? "",
    description: recommandation?.description ?? "",
    effet_attendu: recommandation?.effet_attendu ?? "",
    effort: recommandation?.effort ?? "",
    depend_direction: recommandation?.depend_direction ? "on" : "",
    observations: (recommandation?.observations ?? []).map((o) => o.id).join(","),
  };
  const cochees = new Set(v.observations.split(",").filter(Boolean));
  const erreurDescription = etat.erreurs?.description;

  const choix = (champ: "effet_attendu" | "effort") => {
    const erreur = etat.erreurs?.[champ];
    return (
      <fieldset id={`${prefixe}champ-${champ}`} aria-describedby={erreur ? `${prefixe}erreur-${champ}` : undefined}>
        <legend className="font-medium">{t(`champs.${champ}`)}</legend>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
          {NIVEAUX_EFFET.map((n) => (
            <div key={n} className="flex items-center gap-2">
              <input id={`${prefixe}${champ}-${n}`} type="radio" name={champ} value={n} defaultChecked={v[champ] === n} className="size-5" />
              <label htmlFor={`${prefixe}${champ}-${n}`}>{t(`intensites.${n}`)}</label>
            </div>
          ))}
        </div>
        {erreur && (
          <p id={`${prefixe}erreur-${champ}`} className="mt-1 text-sm text-destructive">
            {erreurs(champ)}
          </p>
        )}
      </fieldset>
    );
  };

  return (
    <form ref={formulaire} action={envoyer} noValidate className="flex flex-col gap-4 rounded-lg border border-border bg-creme p-4">
      {recommandation ? <input type="hidden" name="id" value={recommandation.id} /> : <input type="hidden" name="mission_id" value={missionId} />}
      <ResumeErreurs etat={etat} formulaire="recommandation" ordre={ORDRE} prefixe={prefixe} />
      <ChampTexte nom="intitule" libelle={t("champs.intitule")} etat={etat} formulaire="recommandation" prefixe={prefixe} defaultValue={v.intitule} maxLength={200} />
      <div>
        <Label htmlFor={`${prefixe}champ-description`} className="text-base">
          {t("champs.description")}
        </Label>
        <p id={`${prefixe}aide-description`} className="mt-1 text-sm text-muted-foreground">
          {t("champs.descriptionAide")}
        </p>
        <Textarea
          id={`${prefixe}champ-description`}
          name="description"
          rows={3}
          maxLength={4000}
          defaultValue={v.description}
          aria-invalid={erreurDescription ? true : undefined}
          aria-describedby={`${prefixe}aide-description${erreurDescription ? ` ${prefixe}erreur-description` : ""}`}
          className="mt-2 bg-white"
        />
        {erreurDescription && (
          <p id={`${prefixe}erreur-description`} className="mt-1 text-sm text-destructive">
            {erreurs("description")}
          </p>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {choix("effet_attendu")}
        {choix("effort")}
      </div>
      <div>
        <div className="flex items-center gap-2">
          <input id={`${prefixe}champ-depend_direction`} type="checkbox" name="depend_direction" defaultChecked={v.depend_direction === "on"} aria-describedby={`${prefixe}aide-depend_direction`} className="size-5" />
          <label htmlFor={`${prefixe}champ-depend_direction`} className="font-medium">
            {t("champs.depend_direction")}
          </label>
        </div>
        <p id={`${prefixe}aide-depend_direction`} className="mt-1 text-sm text-muted-foreground">
          {t("champs.dependAide")}
        </p>
      </div>
      <fieldset id={`${prefixe}champ-observations`} aria-describedby={etat.erreurs?.observations ? `${prefixe}erreur-observations` : undefined}>
        <legend className="font-medium">{t("champs.observations")}</legend>
        <p className="mt-1 text-sm text-muted-foreground">{t("champs.observationsAide")}</p>
        {observations.length === 0 ? (
          <p className="mt-2 text-sm">{t("champs.aucuneObservation")}</p>
        ) : (
          NIVEAUX.filter((n) => observations.some((o) => o.niveau === n)).map((n) => (
            <fieldset key={n} className="mt-3">
              <legend className="text-sm font-semibold">{tAudit(`niveaux.${n}.titre`)}</legend>
              <ul className="mt-1 flex flex-col gap-2">
                {observations
                  .filter((o) => o.niveau === n)
                  .map((o) => (
                    <li key={o.id} className="flex items-start gap-2">
                      <input id={`${prefixe}obs-${o.id}`} type="checkbox" name="observations" value={o.id} defaultChecked={cochees.has(o.id)} className="mt-0.5 size-5 shrink-0" />
                      <label htmlFor={`${prefixe}obs-${o.id}`} className="min-w-0 break-words">
                        {t("caseObservation", { date: formaterDate(o.observe_le), nature: tAudit(`natures.${o.nature}`), extrait: extrait(o.constat) })}
                      </label>
                    </li>
                  ))}
              </ul>
            </fieldset>
          ))
        )}
        {etat.erreurs?.observations && (
          <p id={`${prefixe}erreur-observations`} className="mt-2 text-sm text-destructive">
            {erreurs("observations")}
          </p>
        )}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={enCours}>
          {t("enregistrer")}
        </Button>
        <Button type="button" variant="outline" onClick={onAnnuler}>
          {t("annuler")}
        </Button>
      </div>
      <Retour etat={etat} />
    </form>
  );
}

/** Bouton « Ajouter une recommandation » qui déplie le formulaire de création. */
export function AjoutRecommandation({ missionId, observations }: { missionId: string; observations: ObservationACocher[] }) {
  const t = useTranslations("espace.recommandations");
  const [ouvert, setOuvert] = useState(false);
  const annoncer = useAnnonce();
  const bouton = useRef<HTMLButtonElement>(null);
  // Le bouton n'est réaffiché qu'au rendu suivant : la zone d'annonce le cherche jusqu'à ce qu'il apparaisse.
  const fermer = (message?: string) => {
    setOuvert(false);
    annoncer(message ? t(`messages.${message}`) : "", () => bouton.current);
  };
  return (
    <div className="mt-3">
      {ouvert ? (
        <FormulaireRecommandation missionId={missionId} observations={observations} prefixe="reco-ajout-" onFini={fermer} onAnnuler={() => fermer()} />
      ) : (
        <Button ref={bouton} type="button" variant="outline" onClick={() => setOuvert(true)}>
          {t("ajouter")}
        </Button>
      )}
    </div>
  );
}
