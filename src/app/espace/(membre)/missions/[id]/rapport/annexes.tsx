"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Retour } from "@/components/espace/audit-commun";
import { Button } from "@/components/ui/button";
import { enregistrerAnnexes } from "@/lib/audit/actions-rapport";
import { NIVEAUX, type Niveau } from "@/lib/audit/constantes";
import { FIGURES_MAX } from "@/lib/audit/rapport";
import { ETAT_REPOS } from "@/lib/espace/etat";
import { formaterDate } from "@/lib/espace/format";

export type CaptureACocher = { id: string; niveau: Niveau; url: string | null; legende: string; capture_le: string; dans_rapport: boolean };

/** Choix des captures reproduites en annexe, groupées par niveau. */
export function Annexes({ missionId, captures, ouvert }: { missionId: string; captures: CaptureACocher[]; ouvert: boolean }) {
  const t = useTranslations("espace.rapport.annexes");
  const tAudit = useTranslations("espace.audit");
  const [etat, envoyer, enCours] = useActionState(enregistrerAnnexes, ETAT_REPOS);
  if (captures.length === 0) return <p>{t("aucune")}</p>;
  return (
    <form action={envoyer} className="flex flex-col gap-4">
      <input type="hidden" name="mission_id" value={missionId} />
      <p>{t("intro")}</p>
      <p className="text-sm font-semibold">{t("compte", { nombre: captures.filter((c) => c.dans_rapport).length, max: FIGURES_MAX })}</p>
      {NIVEAUX.filter((n) => captures.some((c) => c.niveau === n)).map((n) => (
        <fieldset key={n}>
          <legend className="font-semibold">{tAudit(`niveaux.${n}.titre`)}</legend>
          <ul className="mt-2 grid gap-3 sm:grid-cols-2">
            {captures
              .filter((c) => c.niveau === n)
              .map((c) => {
                const date = formaterDate(c.capture_le);
                return (
                  <li key={c.id} className="flex items-start gap-3 rounded-lg border border-border bg-white p-3">
                    {c.url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- URL signée de courte durée, pas d'optimisation d'image
                      <img src={c.url} alt={t("alt", { date })} className="size-20 shrink-0 rounded border border-border object-cover" />
                    ) : (
                      <span className="size-20 shrink-0 rounded border border-dashed border-border" aria-hidden="true" />
                    )}
                    <div className="flex min-w-0 items-start gap-2">
                      <input id={`annexe-${c.id}`} type="checkbox" name="annexes" value={c.id} defaultChecked={c.dans_rapport} disabled={!ouvert} className="mt-0.5 size-5 shrink-0" />
                      <label htmlFor={`annexe-${c.id}`} className="min-w-0 break-words">
                        {c.legende.trim() ? t("case", { legende: c.legende.trim() }) : t("caseSansLegende", { date })}
                      </label>
                    </div>
                  </li>
                );
              })}
          </ul>
        </fieldset>
      ))}
      {ouvert && (
        <div>
          <Button type="submit" variant="outline" disabled={enCours}>
            {t("enregistrer")}
          </Button>
          <div className="mt-2">
            <Retour etat={etat} succes={t("enregistre")} />
          </div>
        </div>
      )}
    </form>
  );
}
