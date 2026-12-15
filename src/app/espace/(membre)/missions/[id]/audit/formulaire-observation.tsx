"use client";

import {
  useActionState,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from "react";
import { useTranslations } from "next-intl";
import { ChampTexte, ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { creerObservation, modifierObservation } from "@/lib/audit/actions";
import {
  aujourdhuiADouala,
  NATURES,
  type Niveau,
} from "@/lib/audit/constantes";
import type { ObservationListee } from "@/lib/audit/grille";
import { ETAT_REPOS } from "@/lib/espace/etat";
import { Retour } from "@/components/espace/audit-commun";

const ORDRE = ["observe_le", "nature", "support", "constat"];

type Props = {
  missionId: string;
  niveau: Niveau;
  critereId: string | null;
  /** Présente : modification de cette observation ; absente : création. */
  observation?: ObservationListee;
  prefixe: string;
  /** En modification : les critères du niveau entre lesquels l'observation peut être reclassée. */
  criteres?: { id: string; libelle: string }[];
  /** Appelée après un enregistrement réussi, avec la clé du message de succès. */
  onFini: (message: string) => void;
  onAnnuler: () => void;
};

/** Saisie d'une observation : date, nature, support, constat. Le niveau et le critère viennent de l'endroit de la grille. */
export function FormulaireObservation({
  missionId,
  niveau,
  critereId,
  observation,
  prefixe,
  criteres,
  onFini,
  onAnnuler,
}: Props) {
  const t = useTranslations("espace.audit");
  const erreurs = useTranslations("espace.erreurs.observation");
  const [etat, envoyer, enCours] = useActionState(
    observation ? modifierObservation : creerObservation,
    ETAT_REPOS,
  );
  const formulaire = useRef<HTMLFormElement>(null);

  const termine = useEffectEvent((message: string) => onFini(message));
  useEffect(() => {
    if (etat.statut === "succes") termine(etat.message ?? "enregistree");
  }, [etat]);

  useEffect(() => {
    formulaire.current
      ?.querySelector<HTMLInputElement>(
        `#${CSS.escape(`${prefixe}champ-observe_le`)}`,
      )
      ?.focus();
  }, [prefixe]);

  const v = etat.valeurs ?? {
    observe_le: observation?.observe_le ?? aujourdhuiADouala(new Date()),
    nature: observation?.nature ?? "",
    support: observation?.support ?? "",
    constat: observation?.constat ?? "",
  };
  const erreurConstat = etat.erreurs?.constat;
  const erreurNature = etat.erreurs?.nature;

  return (
    <form
      ref={formulaire}
      action={envoyer}
      noValidate
      className="flex flex-col gap-4 rounded-lg border border-border bg-creme p-4"
    >
      {observation ? (
        <input type="hidden" name="id" value={observation.id} />
      ) : (
        <input type="hidden" name="mission_id" value={missionId} />
      )}
      <input type="hidden" name="niveau" value={niveau} />
      {observation && criteres ? (
        <div>
          <Label htmlFor={`${prefixe}champ-critere_id`} className="text-base">
            {t("champs.critere")}
          </Label>
          <select
            id={`${prefixe}champ-critere_id`}
            name="critere_id"
            defaultValue={etat.valeurs?.critere_id ?? critereId ?? ""}
            className="mt-2 block h-11 w-full max-w-full rounded-lg border border-input bg-white px-2 text-base"
          >
            {criteres.map((c) => (
              <option key={c.id} value={c.id}>
                {c.libelle}
              </option>
            ))}
            <option value="">{t("horsGrille")}</option>
          </select>
        </div>
      ) : (
        <input type="hidden" name="critere_id" value={critereId ?? ""} />
      )}
      <ResumeErreurs
        etat={etat}
        formulaire="observation"
        ordre={ORDRE}
        prefixe={prefixe}
      />

      <ChampTexte
        nom="observe_le"
        type="date"
        libelle={t("champs.observe_le")}
        etat={etat}
        formulaire="observation"
        prefixe={prefixe}
        defaultValue={v.observe_le}
        max={aujourdhuiADouala(new Date())}
      />

      <fieldset
        id={`${prefixe}champ-nature`}
        aria-describedby={`${prefixe}aide-nature${erreurNature ? ` ${prefixe}erreur-nature` : ""}`}
      >
        <legend className="font-medium">{t("natureLegende")}</legend>
        <p
          id={`${prefixe}aide-nature`}
          className="mt-1 text-sm text-muted-foreground"
        >
          {t("natureAide")}
        </p>
        <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
          {NATURES.map((n) => (
            <div key={n} className="flex items-center gap-2">
              <input
                id={`${prefixe}nature-${n}`}
                type="radio"
                name="nature"
                value={n}
                defaultChecked={v.nature === n}
                className="size-5"
              />
              <label htmlFor={`${prefixe}nature-${n}`}>
                {t(`natures.${n}`)}
              </label>
            </div>
          ))}
        </div>
        {erreurNature && (
          <p
            id={`${prefixe}erreur-nature`}
            className="mt-1 text-sm text-destructive"
          >
            {erreurs("nature")}
          </p>
        )}
      </fieldset>

      <ChampTexte
        nom="support"
        libelle={t("champs.support")}
        aide={t("champs.supportAide")}
        etat={etat}
        formulaire="observation"
        prefixe={prefixe}
        defaultValue={v.support}
        list={`${prefixe}supports`}
        maxLength={100}
        autoComplete="off"
      />
      <datalist id={`${prefixe}supports`}>
        {(t.raw("supports") as string[]).map((s) => (
          <option key={s} value={s} />
        ))}
      </datalist>

      <div>
        <Label htmlFor={`${prefixe}champ-constat`} className="text-base">
          {t("champs.constat")}
        </Label>
        <Textarea
          id={`${prefixe}champ-constat`}
          name="constat"
          rows={4}
          maxLength={4000}
          defaultValue={v.constat}
          aria-invalid={erreurConstat ? true : undefined}
          aria-describedby={
            erreurConstat ? `${prefixe}erreur-constat` : undefined
          }
          className="mt-2 bg-white"
        />
        {erreurConstat && (
          <p
            id={`${prefixe}erreur-constat`}
            className="mt-1 text-sm text-destructive"
          >
            {erreurs("constat")}
          </p>
        )}
      </div>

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

/** Bouton « Ajouter une observation » qui déplie le formulaire de création sous un critère (ou hors grille). */
export function AjoutObservation({
  missionId,
  niveau,
  critereId,
  prefixe,
}: {
  missionId: string;
  niveau: Niveau;
  critereId: string | null;
  prefixe: string;
}) {
  const t = useTranslations("espace.audit");
  const [ouvert, setOuvert] = useState(false);
  const [annonce, setAnnonce] = useState("");
  const bouton = useRef<HTMLButtonElement>(null);
  const fermer = (message?: string) => {
    setOuvert(false);
    setAnnonce(message ? t(`messages.${message}`) : "");
    requestAnimationFrame(() => bouton.current?.focus());
  };
  return (
    <div className="mt-3">
      {ouvert ? (
        <FormulaireObservation
          missionId={missionId}
          niveau={niveau}
          critereId={critereId}
          prefixe={prefixe}
          onFini={fermer}
          onAnnuler={() => fermer()}
        />
      ) : (
        <Button
          ref={bouton}
          type="button"
          variant="outline"
          onClick={() => setOuvert(true)}
        >
          {t("ajouter")}
        </Button>
      )}
      <p role="status" className="mt-2 text-sm">
        {annonce}
      </p>
    </div>
  );
}
