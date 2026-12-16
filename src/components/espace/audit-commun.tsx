"use client";

import { useActionState, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";

type Action = (etat: EtatAction, formData: FormData) => Promise<EtatAction>;

/** Message après envoi : refus annoncé (role="alert"), succès annoncé poliment (role="status"). */
export function Retour({ etat, succes }: { etat: EtatAction; succes?: string }) {
  const t = useTranslations("espace");
  if (etat.statut === "erreur" && !etat.erreurs) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {t(`refus.${etat.message ?? "serveur"}`, etat.parametres)}
      </p>
    );
  }
  return (
    <p role="status" className="text-sm">
      {etat.statut === "succes" ? succes : ""}
    </p>
  );
}

/** Suppression en deux temps : le bouton demande, un second bouton confirme (ou on annule). */
/**
 * `apresSuppression` : appelé quand la suppression réussit, même si ce bouton a disparu de la page rafraîchie
 * (pour annoncer le message et replacer le focus ailleurs).
 */
export function SuppressionConfirmee({
  action,
  id,
  libelle,
  confirmer,
  avertissement,
  apresSuppression,
  nom,
}: {
  action: Action;
  id: string;
  libelle: string;
  confirmer: string;
  avertissement?: string;
  apresSuppression?: (message: string | undefined) => void;
  /** Nom accessible du bouton quand plusieurs boutons identiques se suivent (une ligne de tableau, par exemple). */
  nom?: string;
}) {
  const t = useTranslations("espace.audit");
  const [demandee, setDemandee] = useState(false);
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(async (precedent, donnees) => {
    const resultat = await action(precedent, donnees);
    if (resultat.statut === "succes") apresSuppression?.(resultat.message);
    return resultat;
  }, ETAT_REPOS);
  if (!demandee) {
    return (
      <Button type="button" variant="outline" onClick={() => setDemandee(true)} aria-label={nom}>
        {libelle}
      </Button>
    );
  }
  return (
    <form action={envoyer} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      {avertissement && <p className="text-sm">{avertissement}</p>}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="destructive" disabled={enCours}>
          {confirmer}
        </Button>
        <Button type="button" variant="outline" onClick={() => setDemandee(false)}>
          {t("annuler")}
        </Button>
      </div>
      <Retour etat={etat} />
    </form>
  );
}
