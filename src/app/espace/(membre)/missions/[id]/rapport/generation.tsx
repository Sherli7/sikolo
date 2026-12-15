"use client";

import { useActionState, useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Retour } from "@/components/espace/audit-commun";
import { Button } from "@/components/ui/button";
import { genererVersionFinale } from "@/lib/audit/actions-rapport";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";

/**
 * Génération d'une version finale, en deux temps (le document sera figé).
 * Après succès : annonce dans une région permanente, retour au bouton, focus sur le titre de la nouvelle version
 * (sans quoi un lecteur d'écran ne saurait pas qu'elle existe, et pourrait en figer une seconde).
 */
export function Generation({ missionId, complet, prochaine }: { missionId: string; complet: boolean; prochaine: number }) {
  const t = useTranslations("espace.rapport.generation");
  const [demandee, setDemandee] = useState(false);
  const [etat, envoyer, enCours] = useActionState(async (precedent: EtatAction, formData: FormData) => {
    const resultat = await genererVersionFinale(precedent, formData);
    if (resultat.statut === "succes") setDemandee(false);
    return resultat;
  }, ETAT_REPOS);
  const version = etat.statut === "succes" ? etat.valeurs?.version : undefined;
  useEffect(() => {
    if (!version) return;
    // La page rafraîchie arrive avec la réponse de l'action ; on attend que le titre de la version soit rendu.
    let minuterie: ReturnType<typeof setTimeout> | undefined;
    const viser = (essais: number) => {
      const titre = document.querySelector<HTMLElement>(`[data-version="${version}"]`);
      if (titre) titre.focus();
      else if (essais > 0) minuterie = setTimeout(() => viser(essais - 1), 100);
    };
    viser(20);
    return () => clearTimeout(minuterie);
  }, [etat, version]);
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
      <Retour etat={etat} />
      <p role="status" className="font-semibold">
        {version ? t("generee", { version }) : ""}
      </p>
    </div>
  );
}
