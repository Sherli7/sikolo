"use client";

import { useTranslations } from "next-intl";
import { SuppressionConfirmee } from "@/components/espace/audit-commun";
import { Button } from "@/components/ui/button";
import { supprimerAction } from "@/lib/audit/actions-plan";
import type { ActionListee } from "@/lib/audit/plan-action";
import { formaterDate } from "@/lib/espace/format";

const CELLULE = "border-t border-border px-3 py-3 align-top break-words";

type Props = { action: ActionListee; recommandation: string; enRetard: boolean; ouvert: boolean; enEdition: boolean; annonce: string; onModifier: () => void };

/** Une ligne du plan. La modification s'ouvre hors du tableau (voir TableauPlan). */
export function LigneAction({ action: a, recommandation, enRetard, ouvert, enEdition, annonce, onModifier }: Props) {
  const t = useTranslations("espace.planAction");
  return (
    <tr>
      <td className={CELLULE}>{recommandation}</td>
      <th scope="row" className={`${CELLULE} text-left font-medium`}>
        {a.intitule}
      </th>
      <td className={CELLULE}>{a.responsable}</td>
      <td className={`${CELLULE} whitespace-nowrap`}>
        {formaterDate(a.echeance)}
        {enRetard && <strong className="mt-1 block rounded bg-destructive/10 px-2 py-0.5 text-destructive">{t("enRetard")}</strong>}
      </td>
      <td className={CELLULE}>{a.indicateur}</td>
      <td className={CELLULE}>{t(`statuts.${a.statut}`)}</td>
      {ouvert && (
        <td className={CELLULE}>
          <div className="flex flex-col items-start gap-2">
            <Button id={`modifier-${a.id}`} type="button" variant="outline" size="sm" onClick={onModifier} aria-expanded={enEdition} aria-controls="edition-action" aria-label={t("edition", { intitule: a.intitule })}>
              {t("modifier")}
            </Button>
            <SuppressionConfirmee action={supprimerAction} id={a.id} libelle={t("supprimer")} confirmer={t("confirmer")} avertissement={t("avertissement")} nom={t("supprimerNom", { intitule: a.intitule })} />
            <p role="status" className="text-sm">
              {annonce}
            </p>
          </div>
        </td>
      )}
    </tr>
  );
}
