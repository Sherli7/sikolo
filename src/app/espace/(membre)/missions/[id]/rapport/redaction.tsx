"use client";

import { useActionState, useRef } from "react";
import { useTranslations } from "next-intl";
import { Retour } from "@/components/espace/audit-commun";
import { ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { enregistrerRedaction } from "@/lib/audit/actions-rapport";
import { ETAT_REPOS } from "@/lib/espace/etat";
import { PropositionIa } from "./proposition-ia";

const CHAMPS = ["contexte", "synthese", "conclusion"] as const;

/** Les trois textes rédigés du rapport ; en lecture seule sur une mission close. `ia` : premier jet proposable (accord donné, service configuré). */
export function Redaction({ missionId, textes, ouvert, ia }: { missionId: string; textes: Record<(typeof CHAMPS)[number], string>; ouvert: boolean; ia: boolean }) {
  const t = useTranslations("espace.rapport.redaction");
  const erreurs = useTranslations("espace.erreurs.redaction");
  const [etat, envoyer, enCours] = useActionState(enregistrerRedaction, ETAT_REPOS);
  const v = etat.valeurs ?? textes;
  const zones = { contexte: useRef<HTMLTextAreaElement>(null), synthese: useRef<HTMLTextAreaElement>(null), conclusion: useRef<HTMLTextAreaElement>(null) };
  // Remplit la zone sans enregistrer : la personne relit, corrige, puis enregistre elle-même.
  const remplir = (champ: (typeof CHAMPS)[number], texte: string) => {
    const zone = zones[champ].current;
    if (!zone) return;
    zone.value = texte;
    zone.focus();
  };
  return (
    <form action={envoyer} noValidate className="flex flex-col gap-5">
      <input type="hidden" name="mission_id" value={missionId} />
      <ResumeErreurs etat={etat} formulaire="redaction" ordre={[...CHAMPS]} prefixe="redaction-" />
      <p className="text-sm text-muted-foreground">{t("paragraphes")}</p>
      {CHAMPS.map((champ) => {
        const erreur = etat.erreurs?.[champ];
        return (
          <div key={champ}>
            <Label htmlFor={`redaction-champ-${champ}`} className="text-base">
              {t(champ)}
            </Label>
            <p id={`redaction-aide-${champ}`} className="mt-1 text-sm text-muted-foreground">
              {t(`${champ}Aide`)}
            </p>
            <Textarea
              ref={zones[champ]}
              id={`redaction-champ-${champ}`}
              name={champ}
              rows={champ === "synthese" ? 8 : 5}
              maxLength={6000}
              defaultValue={v[champ]}
              readOnly={!ouvert}
              aria-invalid={erreur ? true : undefined}
              aria-describedby={`redaction-aide-${champ}${erreur ? ` redaction-erreur-${champ}` : ""}`}
              className="mt-2 bg-white"
            />
            {erreur && (
              <p id={`redaction-erreur-${champ}`} className="mt-1 text-sm text-destructive">
                {erreurs(champ)}
              </p>
            )}
            {ia && ouvert && champ !== "contexte" && <PropositionIa missionId={missionId} champ={champ} onReprendre={(texte) => remplir(champ, texte)} />}
          </div>
        );
      })}
      {ouvert && (
        <div>
          <Button type="submit" disabled={enCours}>
            {t("enregistrer")}
          </Button>
          <div className="mt-2">
            <Retour etat={etat} succes={t("enregistres")} />
          </div>
        </div>
      )}
    </form>
  );
}
