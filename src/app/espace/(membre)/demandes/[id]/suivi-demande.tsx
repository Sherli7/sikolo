"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { StatutDemande } from "@/lib/espace/demandes";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";
import { assigner, changerStatut, supprimer } from "./actions";

function Retour({ etat, succes }: { etat: EtatAction; succes?: string }) {
  const t = useTranslations("espace");
  if (etat.statut === "erreur") {
    return (
      <p role="alert" className="text-sm text-destructive">
        {t(`refus.${etat.message ?? "serveur"}`)}
      </p>
    );
  }
  return (
    <p role="status" className="text-sm">
      {etat.statut === "succes" ? succes : ""}
    </p>
  );
}

/** Boutons de changement de statut (seulement les transitions permises). */
export function TransitionsDemande({ id, statut, transitions }: { id: string; statut: StatutDemande; transitions: StatutDemande[] }) {
  const t = useTranslations("espace.demandes.fiche");
  const [etat, envoyer, enCours] = useActionState(changerStatut, ETAT_REPOS);
  if (transitions.length === 0) return null;
  const libelle = (cible: StatutDemande) =>
    cible === "en_qualification" && statut === "sans_suite" ? t("transitions.rouvrir") : t(`transitions.${cible as "en_qualification" | "sans_suite"}`);
  return (
    <form action={envoyer} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-2">
        {transitions.map((cible) => (
          <Button key={cible} type="submit" name="statut" value={cible} variant="outline" disabled={enCours}>
            {libelle(cible)}
          </Button>
        ))}
      </div>
      <Retour etat={etat} succes={t("statutEnregistre")} />
    </form>
  );
}

/** Choix du membre assigné (administration). */
export function AssignationDemande({ id, assignee, membres, personne }: { id: string; assignee: string | null; membres: { id: string; nom: string }[]; personne: string }) {
  const t = useTranslations("espace.demandes.fiche");
  const [etat, envoyer, enCours] = useActionState(assigner, ETAT_REPOS);
  return (
    <form action={envoyer} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <label htmlFor="champ-assignee" className="font-medium">
        {t("assigner")}
      </label>
      <div className="flex flex-wrap gap-2">
        <select id="champ-assignee" name="assignee" defaultValue={assignee ?? ""} className="h-10 min-w-0 rounded-lg border border-input bg-white px-2">
          <option value="">{personne}</option>
          {membres.map((m) => (
            <option key={m.id} value={m.id}>
              {m.nom}
            </option>
          ))}
        </select>
        <Button type="submit" variant="outline" disabled={enCours}>
          {t("assignerBouton")}
        </Button>
      </div>
      <Retour etat={etat} succes={t("assignationEnregistree")} />
    </form>
  );
}

/** Suppression définitive d'une demande sans suite, après confirmation (administration). */
export function SuppressionDemande({ id }: { id: string }) {
  const t = useTranslations("espace.demandes.fiche");
  const [etat, envoyer, enCours] = useActionState(supprimer, ETAT_REPOS);
  return (
    <form action={envoyer} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <div>
        <Button
          type="submit"
          variant="destructive"
          disabled={enCours}
          onClick={(e) => {
            if (!window.confirm(t("confirmerSuppression"))) e.preventDefault();
          }}
        >
          {t("supprimer")}
        </Button>
      </div>
      <Retour etat={etat} />
    </form>
  );
}
