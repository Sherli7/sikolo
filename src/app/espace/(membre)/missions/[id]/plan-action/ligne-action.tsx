"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { SuppressionConfirmee } from "@/components/espace/audit-commun";
import { Button } from "@/components/ui/button";
import { supprimerAction } from "@/lib/audit/actions-plan";
import type { ActionListee } from "@/lib/audit/plan-action";
import { formaterDate } from "@/lib/espace/format";
import { FormulaireAction } from "./formulaire-action";

const CELLULE = "border-t border-border px-3 py-3 align-top break-words";

/** Une ligne du plan ; en modification, le formulaire s'ouvre dans une ligne pleine largeur juste en dessous. */
export function LigneAction({ action: a, recommandation, enRetard, ouvert }: { action: ActionListee; recommandation: string; enRetard: boolean; ouvert: boolean }) {
  const t = useTranslations("espace.planAction");
  const [edition, setEdition] = useState(false);
  const [annonce, setAnnonce] = useState("");
  const bouton = useRef<HTMLButtonElement>(null);
  const fermer = (message?: string) => {
    setEdition(false);
    setAnnonce(message ? t(`messages.${message}`) : "");
    requestAnimationFrame(() => bouton.current?.focus());
  };

  return (
    <>
      <tr>
        <td className={CELLULE}>{recommandation}</td>
        <td className={`${CELLULE} font-medium`}>{a.intitule}</td>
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
              <Button ref={bouton} type="button" variant="outline" size="sm" onClick={() => setEdition(true)} aria-expanded={edition}>
                {t("modifier")}
              </Button>
              <SuppressionConfirmee action={supprimerAction} id={a.id} libelle={t("supprimer")} confirmer={t("confirmer")} avertissement={t("avertissement")} />
              <p role="status" className="text-sm">
                {annonce}
              </p>
            </div>
          </td>
        )}
      </tr>
      {edition && (
        <tr>
          <td colSpan={7} className="border-t border-border bg-creme px-3 py-4">
            <fieldset>
              <legend className="mb-3 font-semibold">{t("edition", { intitule: a.intitule })}</legend>
              <FormulaireAction prefixe={`action-${a.id}-`} action={a} onFini={fermer} onAnnuler={() => fermer()} />
            </fieldset>
          </td>
        </tr>
      )}
    </>
  );
}
