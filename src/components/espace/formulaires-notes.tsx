"use client";

import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ajouterNote, modifierNote } from "@/lib/espace/actions-notes";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";
import type { CibleNote } from "@/lib/validation/espace";

function Retour({ etat, succes }: { etat: EtatAction; succes: string }) {
  const t = useTranslations("espace");
  if (etat.statut === "erreur" && !etat.erreurs) {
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

/** Champ de saisie d'une note, avec son erreur reliée. */
function ChampNote({
  id,
  libelle,
  aide,
  etat,
  defaut,
}: {
  id: string;
  libelle: string;
  aide?: string;
  etat: EtatAction;
  defaut?: string;
}) {
  const t = useTranslations("espace");
  const erreur = etat.erreurs?.contenu;
  const decrit =
    [aide ? `${id}-aide` : null, erreur ? `${id}-erreur` : null]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <div>
      <Label htmlFor={id} className="text-base">
        {libelle}
      </Label>
      {aide && (
        <p id={`${id}-aide`} className="mt-1 text-sm text-muted-foreground">
          {aide}
        </p>
      )}
      <Textarea
        id={id}
        name="contenu"
        required
        maxLength={5000}
        rows={4}
        defaultValue={
          etat.statut === "erreur" ? (etat.valeurs?.contenu ?? defaut) : defaut
        }
        aria-invalid={erreur ? true : undefined}
        aria-describedby={decrit}
        className="mt-2"
      />
      {erreur && (
        <p id={`${id}-erreur`} className="mt-1 text-sm text-destructive">
          {t("erreurs.note.contenu")}
        </p>
      )}
    </div>
  );
}

export function FormulaireNouvelleNote({
  cible,
  cibleId,
}: {
  cible: CibleNote;
  cibleId: string;
}) {
  const t = useTranslations("espace.notes");
  const [etat, envoyer, enCours] = useActionState(ajouterNote, ETAT_REPOS);
  const formulaire = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (etat.statut === "succes") formulaire.current?.reset();
  }, [etat]);
  return (
    <form
      ref={formulaire}
      action={envoyer}
      className="mt-6 flex flex-col gap-3"
    >
      <input type="hidden" name="cible" value={cible} />
      <input type="hidden" name="cibleId" value={cibleId} />
      <ChampNote
        id="nouvelle-note"
        libelle={t("nouvelle")}
        aide={t("aide")}
        etat={etat}
      />
      <div>
        <Button type="submit" disabled={enCours}>
          {t("ajouter")}
        </Button>
      </div>
      <Retour etat={etat} succes={t("ajoutee")} />
    </form>
  );
}

export function FormulaireModifierNote({
  id,
  contenu,
}: {
  id: string;
  contenu: string;
}) {
  const t = useTranslations("espace.notes");
  const [etat, envoyer, enCours] = useActionState(modifierNote, ETAT_REPOS);
  return (
    <details className="mt-2">
      <summary className="cursor-pointer text-sm font-semibold text-bleu-fonce underline">
        {t("modifier")}
      </summary>
      <form action={envoyer} className="mt-3 flex flex-col gap-3">
        <input type="hidden" name="id" value={id} />
        <ChampNote
          id={`note-${id}`}
          libelle={t("modifierLibelle")}
          etat={etat}
          defaut={contenu}
        />
        <div>
          <Button type="submit" variant="outline" size="sm" disabled={enCours}>
            {t("enregistrer")}
          </Button>
        </div>
        <Retour etat={etat} succes={t("enregistree")} />
      </form>
    </details>
  );
}
