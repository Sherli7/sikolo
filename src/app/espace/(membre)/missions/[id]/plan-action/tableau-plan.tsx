"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { ActionListee } from "@/lib/audit/plan-action";
import { FormulaireAction } from "./formulaire-action";
import { LigneAction } from "./ligne-action";

export type LignePlan = { action: ActionListee; recommandation: string; enRetard: boolean };

/**
 * Tableau du plan, dans un conteneur qui défile seul. Le formulaire de modification s'ouvre sous le tableau,
 * à la largeur de la page (et non dans une ligne de 56 rem), le focus y est placé puis rendu au bouton « Modifier ».
 */
export function TableauPlan({ lignes, ouvert, colonnes }: { lignes: LignePlan[]; ouvert: boolean; colonnes: string[] }) {
  const t = useTranslations("espace.planAction");
  const [enEdition, setEnEdition] = useState<string | null>(null);
  const [annonce, setAnnonce] = useState<{ id: string; texte: string } | null>(null);
  const zone = useRef<HTMLFieldSetElement>(null);
  const editee = lignes.find((l) => l.action.id === enEdition)?.action;

  useEffect(() => {
    if (enEdition) zone.current?.querySelector<HTMLInputElement>("input:not([type=hidden])")?.focus();
  }, [enEdition]);

  const fermer = (id: string, message?: string) => {
    setEnEdition(null);
    setAnnonce(message ? { id, texte: t(`messages.${message}`) } : null);
    requestAnimationFrame(() => document.getElementById(`modifier-${id}`)?.focus());
  };

  return (
    <>
      <div role="region" aria-labelledby="titre-plan" tabIndex={0} className="mt-8 max-w-full overflow-x-auto rounded-lg border border-border bg-white">
        <table className="w-full min-w-[56rem] border-collapse text-left text-sm">
          <caption id="titre-plan" className="px-3 py-3 text-left font-titre text-2xl font-semibold">
            {t("tableau")}
          </caption>
          <thead>
            <tr>
              {colonnes.map((c) => (
                <th key={c} scope="col" className="px-3 py-2 font-semibold">
                  {t(`colonnes.${c}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {lignes.map((l) => (
              <LigneAction
                key={l.action.id}
                {...l}
                ouvert={ouvert}
                enEdition={enEdition === l.action.id}
                annonce={annonce?.id === l.action.id ? annonce.texte : ""}
                onModifier={() => setEnEdition(l.action.id)}
              />
            ))}
          </tbody>
        </table>
      </div>
      <div id="edition-action">
        {ouvert && editee && (
          <fieldset ref={zone} className="mt-4 rounded-lg border border-border bg-creme p-4">
            <legend className="px-1 font-semibold break-words">{t("edition", { intitule: editee.intitule })}</legend>
            <FormulaireAction key={editee.id} prefixe={`action-${editee.id}-`} action={editee} onFini={(m) => fermer(editee.id, m)} onAnnuler={() => fermer(editee.id)} />
          </fieldset>
        )}
      </div>
    </>
  );
}
