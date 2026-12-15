"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { supprimerObservation } from "@/lib/audit/actions";
import type { ObservationListee } from "@/lib/audit/grille";
import { formaterDate } from "@/lib/espace/format";
import { Captures, type CaptureAffichee } from "./captures";
import { SuppressionConfirmee } from "@/components/espace/audit-commun";
import { useAnnonce } from "@/components/espace/annonce";
import { FormulaireObservation } from "./formulaire-observation";

/** Une observation : date, nature (en toutes lettres), support, constat, captures ; modification et suppression si la mission est ouverte. */
export function CarteObservation({
  missionId,
  observation,
  captures,
  criteres,
  ouvert,
}: {
  missionId: string;
  observation: ObservationListee;
  captures: CaptureAffichee[];
  /** Critères du niveau proposés pour reclasser l'observation. */
  criteres: { id: string; libelle: string }[];
  ouvert: boolean;
}) {
  const t = useTranslations("espace.audit");
  const [edition, setEdition] = useState(false);
  const [annonce, setAnnonce] = useState("");
  const bouton = useRef<HTMLButtonElement>(null);
  const titre = `observation-${observation.id}`;
  const annoncer = useAnnonce();
  const carte = useRef<HTMLElement>(null);

  // La carte disparaît : le focus va au titre de sa section (critère ou « Hors grille »), repéré avant la suppression.
  const apresSuppression = () => {
    const section = carte.current?.parentElement?.closest("section");
    const id = section?.getAttribute("aria-labelledby");
    annoncer(t("messages.supprimee"), () =>
      id ? document.getElementById(id) : null,
    );
  };

  const fermer = (message?: string) => {
    setEdition(false);
    setAnnonce(message ? t(`messages.${message}`) : "");
    requestAnimationFrame(() => bouton.current?.focus());
  };

  return (
    <article
      ref={carte}
      aria-labelledby={titre}
      className="rounded-lg border border-border bg-white p-4"
    >
      <h4
        id={titre}
        className="flex flex-wrap items-center gap-x-3 gap-y-1 font-semibold"
      >
        <span>
          {t("observeeLe", { date: formaterDate(observation.observe_le) })}
        </span>
        <span className="rounded-full bg-beige/40 px-3 py-0.5 text-sm font-medium text-beige-fonce">
          {t(`natures.${observation.nature}`)}
        </span>
        <span className="text-sm font-normal">{observation.support}</span>
      </h4>
      {edition ? (
        <div className="mt-3">
          <FormulaireObservation
            missionId={missionId}
            niveau={observation.niveau}
            critereId={observation.critere_id}
            observation={observation}
            prefixe={`modif-${observation.id}-`}
            criteres={criteres}
            onFini={fermer}
            onAnnuler={() => fermer()}
          />
        </div>
      ) : (
        <>
          <p className="mt-2 break-words whitespace-pre-wrap">
            {observation.constat}
          </p>
          {ouvert && (
            <div className="mt-3 flex flex-wrap items-start gap-2">
              <Button
                ref={bouton}
                type="button"
                variant="outline"
                onClick={() => setEdition(true)}
              >
                {t("modifier")}
              </Button>
              <SuppressionConfirmee
                action={supprimerObservation}
                id={observation.id}
                libelle={t("supprimer")}
                confirmer={t("confirmer")}
                avertissement={t("avertissement")}
                apresSuppression={apresSuppression}
              />
            </div>
          )}
        </>
      )}
      <p role="status" className="text-sm">
        {annonce}
      </p>
      <Captures
        observationId={observation.id}
        observeLe={observation.observe_le}
        pieces={captures}
        ouvert={ouvert}
      />
    </article>
  );
}
