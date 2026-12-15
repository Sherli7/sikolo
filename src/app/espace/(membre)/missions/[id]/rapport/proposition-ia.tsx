"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
} from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import {
  proposerPremierJet,
  type EtatProposition,
} from "@/lib/audit/actions-ia";
import type { ChampIa } from "@/lib/ia/donnees";

const REPOS: EtatProposition = { statut: "repos" };

/**
 * Premier jet proposé par l'IA sous un champ du rapport. Le texte n'est jamais enregistré ici :
 * « Reprendre dans le champ » passe le texte à `onReprendre`, qui remplit la zone ; l'enregistrement reste « Enregistrer les textes ».
 */
export function PropositionIa({
  missionId,
  champ,
  onReprendre,
}: {
  missionId: string;
  champ: ChampIa;
  onReprendre: (texte: string) => void;
}) {
  const t = useTranslations("espace.rapport.ia");
  const refus = useTranslations("espace.refus");
  const [etat, envoyer, enCours] = useActionState(proposerPremierJet, REPOS);
  const [ecartee, setEcartee] = useState<EtatProposition | null>(null);
  const [reprisPour, setReprisPour] = useState<EtatProposition | null>(null);
  const titre = useRef<HTMLHeadingElement>(null);
  const bouton = useRef<HTMLButtonElement>(null);
  const visible = etat.statut === "ok" && ecartee !== etat;
  const reprise = reprisPour !== null && reprisPour === etat;

  useEffect(() => {
    if (etat.statut === "ok") titre.current?.focus();
    // Le bouton désactivé pendant la demande a perdu le focus : on le lui rend en cas d'erreur.
    else if (etat.statut === "erreur") bouton.current?.focus();
  }, [etat]);

  // Pas de <form> ici : ce bloc vit dans le formulaire des textes, et un formulaire imbriqué est invalide.
  const demander = () => {
    const donnees = new FormData();
    donnees.set("mission_id", missionId);
    donnees.set("champ", champ);
    startTransition(() => envoyer(donnees));
  };

  const reprendre = () => {
    if (etat.statut !== "ok") return;
    onReprendre(etat.texte);
    setReprisPour(etat);
    setEcartee(etat);
  };

  const ecarter = () => {
    setEcartee(etat);
    bouton.current?.focus();
  };

  return (
    <div className="mt-2 flex flex-col gap-2">
      <div>
        <Button
          ref={bouton}
          type="button"
          variant="outline"
          size="sm"
          disabled={enCours}
          onClick={demander}
        >
          {enCours ? t("enCours") : t(`proposer.${champ}`)}
        </Button>
      </div>
      {etat.statut === "erreur" && (
        <p role="alert" className="text-sm text-destructive">
          {refus(refus.has(etat.message) ? etat.message : "serveur")}
        </p>
      )}
      {visible && etat.statut === "ok" && (
        <section className="rounded-md border border-border bg-muted/40 p-4">
          <h4
            ref={titre}
            tabIndex={-1}
            className="font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {t("titre")}
          </h4>
          <p className="mt-1 text-sm text-muted-foreground">
            {t("avertissement")}
          </p>
          <div className="mt-3 flex flex-col gap-3 text-sm">
            {etat.texte.split(/\n\s*\n/).map((p, i) => (
              <p key={i} className="whitespace-pre-line">
                {p}
              </p>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button type="button" size="sm" onClick={reprendre}>
              {t("reprendre")}
            </Button>
            <Button type="button" size="sm" variant="outline" onClick={ecarter}>
              {t("ecarter")}
            </Button>
          </div>
        </section>
      )}
      {/* Seuls des messages courts sont annoncés ; le titre de l'encadré reçoit le focus. */}
      <p role="status" className="text-sm">
        {reprise ? t("repris") : ""}
      </p>
    </div>
  );
}
