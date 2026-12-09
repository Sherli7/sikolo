"use client";

import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { ChampTexte, ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";
import { inviter } from "./actions";

export function FormulaireInvitation() {
  const t = useTranslations("espace.utilisateurs");
  const roles = useTranslations("espace.roles");
  const erreurs = useTranslations("espace.erreurs.invitation");
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(inviter, ETAT_REPOS);
  const confirmation = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (etat.statut === "succes") confirmation.current?.focus();
  }, [etat]);

  const succes = etat.statut === "succes";
  const v = succes ? {} : (etat.valeurs ?? {});
  return (
    <form key={JSON.stringify(etat)} action={envoyer} noValidate className="space-y-5">
      {succes && (
        <p ref={confirmation} tabIndex={-1} role="status" className="rounded-lg border-2 border-bleu bg-white p-4 outline-none">
          {t("invitationEnvoyee", { email: etat.valeurs?.email ?? "" })}
        </p>
      )}
      <ResumeErreurs
        etat={etat}
        formulaire="invitation"
        ordre={["nom", "email", "role"]}
        messageGlobal={etat.message ? t(`messages.${etat.message}`) : undefined}
      />
      <div className="grid gap-5 md:grid-cols-3">
        <ChampTexte nom="nom" libelle={t("nom")} autoComplete="off" required etat={etat} formulaire="invitation" defaultValue={v.nom ?? ""} />
        <ChampTexte nom="email" libelle={t("email")} type="email" autoComplete="off" required etat={etat} formulaire="invitation" defaultValue={v.email ?? ""} />
        <div>
          <Label htmlFor="champ-role" className="text-base">
            {t("role")}
          </Label>
          <select
            id="champ-role"
            name="role"
            defaultValue={v.role || "consultant"}
            aria-invalid={etat.erreurs?.role ? true : undefined}
            aria-describedby={etat.erreurs?.role ? "erreur-role" : undefined}
            className="mt-2 h-11 w-full rounded-md border border-input bg-white px-3 text-base"
          >
            <option value="consultant">{roles("consultant")}</option>
            <option value="admin">{roles("admin")}</option>
          </select>
          {etat.erreurs?.role && (
            <p id="erreur-role" className="mt-1 text-sm text-destructive">
              {erreurs("role")}
            </p>
          )}
        </div>
      </div>
      <Button type="submit" size="lg" disabled={enCours}>
        {enCours ? t("envoiEnCours") : t("envoyer")}
      </Button>
    </form>
  );
}
