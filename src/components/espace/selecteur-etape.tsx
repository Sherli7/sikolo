"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { changerEtape } from "@/lib/espace/actions-missions";
import { ETAT_REPOS } from "@/lib/espace/etat";
import {
  ETAPES,
  PHASES,
  etapesDeLaPhase,
  type Etape,
} from "@/lib/espace/parcours";

/** Fait avancer ou reculer une mission : étape précédente, suivante, ou choix direct parmi les onze, regroupées par phase. */
export function SelecteurEtape({
  id,
  etape,
  desactive,
}: {
  id: string;
  etape: Etape;
  desactive: boolean;
}) {
  const t = useTranslations("espace");
  const [etat, envoyer, enCours] = useActionState(changerEtape, ETAT_REPOS);
  if (desactive) return null;
  const libelle = (e: number) => t(`parcours.etapes.${e}`);
  const precedente = etape > ETAPES[0] ? etape - 1 : null;
  const suivante = etape < ETAPES[ETAPES.length - 1] ? etape + 1 : null;
  const majuscule = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  return (
    <div className="flex flex-col gap-3">
      <form action={envoyer} className="flex flex-wrap gap-2">
        <input type="hidden" name="id" value={id} />
        {precedente && (
          <Button
            type="submit"
            name="etape"
            value={precedente}
            variant="outline"
            disabled={enCours}
          >
            {t("missions.selecteur.precedente", { etape: libelle(precedente) })}
          </Button>
        )}
        {suivante && (
          <Button
            type="submit"
            name="etape"
            value={suivante}
            disabled={enCours}
          >
            {t("missions.selecteur.suivante", { etape: libelle(suivante) })}
          </Button>
        )}
      </form>
      <form action={envoyer} className="flex flex-col gap-2">
        <input type="hidden" name="id" value={id} />
        <label htmlFor="champ-etape" className="font-medium">
          {t("missions.selecteur.aller")}
        </label>
        <div className="flex flex-wrap gap-2">
          <select
            id="champ-etape"
            name="etape"
            defaultValue={etape}
            key={etape}
            className="h-10 min-w-0 max-w-full rounded-lg border border-input bg-white px-2"
          >
            {PHASES.map((p) => (
              <optgroup key={p} label={majuscule(t(`parcours.phases.${p}`))}>
                {etapesDeLaPhase(p).map((e) => (
                  <option key={e} value={e}>
                    {t("missions.selecteur.option", {
                      n: e,
                      etape: libelle(e),
                    })}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <Button type="submit" variant="outline" disabled={enCours}>
            {t("missions.selecteur.changer")}
          </Button>
        </div>
      </form>
      {etat.statut === "erreur" ? (
        <p role="alert" className="text-sm text-destructive">
          {t(`refus.${etat.message ?? "serveur"}`)}
        </p>
      ) : (
        <p role="status" className="text-sm">
          {etat.statut === "succes" && etat.valeurs?.etape
            ? t("missions.selecteur.enregistree", {
                etape: libelle(Number(etat.valeurs.etape)),
              })
            : ""}
        </p>
      )}
    </div>
  );
}
