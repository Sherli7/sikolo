"use client";

import Link from "next/link";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useAnnonce } from "@/components/espace/annonce";
import { SuppressionConfirmee } from "@/components/espace/audit-commun";
import { Button } from "@/components/ui/button";
import { supprimerRecommandation } from "@/lib/audit/actions-recommandations";
import { extrait, type RecommandationListee } from "@/lib/audit/recommandations";
import { formaterDate } from "@/lib/espace/format";
import { FormulaireRecommandation, type ObservationACocher } from "./formulaire-recommandation";

/** Une recommandation : intitulé, effet et effort en toutes lettres, description, constats liés ; modification et suppression si la mission est ouverte. */
export function CarteRecommandation({ missionId, recommandation: r, nbActions, observations, ouvert }: { missionId: string; recommandation: RecommandationListee; nbActions: number; observations: ObservationACocher[]; ouvert: boolean }) {
  const t = useTranslations("espace.recommandations");
  const tAudit = useTranslations("espace.audit");
  const [edition, setEdition] = useState(false);
  const annoncer = useAnnonce();
  const titre = `recommandation-${r.id}`;
  const titreConstats = `constats-${r.id}`;
  const idBouton = `modifier-${r.id}`;

  // Message de page et bouton retrouvé par son id : la carte est recréée quand elle change de groupe.
  const fermer = (message?: string) => {
    setEdition(false);
    annoncer(message ? t(`messages.${message}`) : "", () => document.getElementById(idBouton));
  };

  return (
    <article aria-labelledby={titre} className="rounded-lg border border-border bg-white p-4">
      <h3 id={titre} className="text-lg font-semibold break-words">
        {r.intitule}
      </h3>
      {edition ? (
        <div className="mt-3">
          <FormulaireRecommandation missionId={missionId} recommandation={r} observations={observations} prefixe={`reco-${r.id}-`} onFini={fermer} onAnnuler={() => fermer()} />
        </div>
      ) : (
        <>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
            <span className="rounded-full bg-beige/40 px-3 py-0.5 font-medium text-beige-fonce">{t("effet", { valeur: t(`valeurs.${r.effet_attendu}`) })}</span>
            <span className="rounded-full bg-beige/40 px-3 py-0.5 font-medium text-beige-fonce">{t("effort", { valeur: t(`valeurs.${r.effort}`) })}</span>
          </p>
          {r.description && <p className="mt-2 break-words whitespace-pre-wrap">{r.description}</p>}
          <h4 id={titreConstats} className="mt-3 text-sm font-semibold">
            {t("constatsLies")}
          </h4>
          {r.observations.length === 0 ? (
            <p className="text-sm">{t("aucunConstat")}</p>
          ) : (
            <ul aria-labelledby={titreConstats} className="mt-1 list-disc space-y-1 pl-5 text-sm">
              {r.observations.map((o) => (
                <li key={o.id} className="break-words">
                  {t("constat", { niveau: String(o.niveau), date: formaterDate(o.observe_le), nature: tAudit(`natures.${o.nature}`), extrait: extrait(o.constat) })}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-3 text-sm font-semibold">{t("actionsPrevues", { nombre: nbActions })}</p>
          {ouvert && (
            <div className="mt-3 flex flex-wrap items-start gap-2">
              <Link href={`/espace/missions/${missionId}/plan-action?recommandation=${r.id}#nouvelle-action`} className="inline-flex h-9 items-center rounded-md border border-bleu-fonce px-4 font-medium text-bleu-fonce underline-offset-4 hover:underline">
                {t("ajouterAction")}
              </Link>
              <Button id={idBouton} type="button" variant="outline" onClick={() => setEdition(true)}>
                {t("modifier")}
              </Button>
              <SuppressionConfirmee action={supprimerRecommandation} id={r.id} libelle={t("supprimer")} confirmer={t("confirmer")} avertissement={t("avertissement")} />
            </div>
          )}
        </>
      )}
    </article>
  );
}
