"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Retour } from "@/components/espace/audit-commun";
import { Button } from "@/components/ui/button";
import { genererVersionFinale } from "@/lib/audit/actions-rapport";
import { ETAT_REPOS } from "@/lib/espace/etat";

/** Génération d'une version finale, en deux temps (le document sera figé). */
export function Generation({ missionId, complet, prochaine }: { missionId: string; complet: boolean; prochaine: number }) {
  const t = useTranslations("espace.rapport.generation");
  const [demandee, setDemandee] = useState(false);
  const [etat, envoyer, enCours] = useActionState(genererVersionFinale, ETAT_REPOS);
  return (
    <div className="flex flex-col gap-3">
      {!complet && <p id="generation-incomplet">{t("incomplet")}</p>}
      {!demandee || !complet ? (
        <div>
          <Button type="button" disabled={!complet} aria-describedby={complet ? undefined : "generation-incomplet"} onClick={() => setDemandee(true)}>
            {t("bouton")}
          </Button>
        </div>
      ) : (
        <form action={envoyer} className="flex flex-col gap-3 rounded-lg border-2 border-beige-fonce bg-white p-4">
          <input type="hidden" name="mission_id" value={missionId} />
          <p className="font-semibold">{t("confirmation", { version: prochaine })}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={enCours}>
              {enCours ? t("enCours") : t("confirmer")}
            </Button>
            <Button type="button" variant="outline" disabled={enCours} onClick={() => setDemandee(false)}>
              {t("annuler")}
            </Button>
          </div>
        </form>
      )}
      <Retour etat={etat} succes={t("generee")} />
    </div>
  );
}
