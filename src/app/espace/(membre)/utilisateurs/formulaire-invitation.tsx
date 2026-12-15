"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChampTexte, ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";
import { inviter } from "./actions";
import { useMessageCompte } from "./message-compte";

export function FormulaireInvitation({
  institutions,
}: {
  institutions: { id: string; nom: string }[];
}) {
  const t = useTranslations("espace.utilisateurs");
  const messageCompte = useMessageCompte();
  const roles = useTranslations("espace.roles");
  const erreurs = useTranslations("espace.erreurs.invitation");
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(
    inviter,
    ETAT_REPOS,
  );
  const confirmation = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (etat.statut === "succes") confirmation.current?.focus();
  }, [etat]);

  const succes = etat.statut === "succes";
  const v = succes ? {} : (etat.valeurs ?? {});
  const [role, setRole] = useState(v.role || "consultant");
  return (
    <form
      key={JSON.stringify(etat)}
      action={envoyer}
      noValidate
      className="space-y-5"
    >
      {succes && (
        <p
          ref={confirmation}
          tabIndex={-1}
          role="status"
          className="rounded-lg border-2 border-bleu bg-white p-4 outline-none"
        >
          {t("invitationEnvoyee", { email: etat.valeurs?.email ?? "" })}
        </p>
      )}
      <ResumeErreurs
        etat={etat}
        formulaire="invitation"
        ordre={["nom", "email", "role", "institution_id"]}
        messageGlobal={etat.message ? messageCompte(etat.message) : undefined}
      />
      <div className="grid gap-5 md:grid-cols-3">
        <ChampTexte
          nom="nom"
          libelle={t("nom")}
          autoComplete="off"
          required
          etat={etat}
          formulaire="invitation"
          defaultValue={v.nom ?? ""}
        />
        <ChampTexte
          nom="email"
          libelle={t("email")}
          type="email"
          autoComplete="off"
          required
          etat={etat}
          formulaire="invitation"
          defaultValue={v.email ?? ""}
        />
        <div>
          <Label htmlFor="champ-role" className="text-base">
            {t("role")}
          </Label>
          <select
            id="champ-role"
            name="role"
            value={role}
            onChange={(e) => setRole(e.target.value)}
            aria-invalid={etat.erreurs?.role ? true : undefined}
            aria-describedby={etat.erreurs?.role ? "erreur-role" : undefined}
            className="mt-2 h-11 w-full rounded-md border border-input bg-white px-3 text-base"
          >
            <option value="consultant">{roles("consultant")}</option>
            <option value="admin">{roles("admin")}</option>
            <option value="client">{roles("client")}</option>
          </select>
          {etat.erreurs?.role && (
            <p id="erreur-role" className="mt-1 text-sm text-destructive">
              {erreurs("role")}
            </p>
          )}
        </div>
      </div>
      {role === "client" && (
        <div className="max-w-md">
          <Label htmlFor="champ-institution_id" className="text-base">
            {t("institution")}
          </Label>
          <select
            id="champ-institution_id"
            name="institution_id"
            defaultValue={v.institution_id ?? ""}
            aria-invalid={etat.erreurs?.institution_id ? true : undefined}
            aria-describedby={
              etat.erreurs?.institution_id ? "erreur-institution_id" : undefined
            }
            className="mt-2 h-11 w-full rounded-md border border-input bg-white px-3 text-base"
          >
            <option value="">{t("institutionChoisir")}</option>
            {institutions.map((i) => (
              <option key={i.id} value={i.id}>
                {i.nom}
              </option>
            ))}
          </select>
          {etat.erreurs?.institution_id && (
            <p
              id="erreur-institution_id"
              className="mt-1 text-sm text-destructive"
            >
              {erreurs("institution_id")}
            </p>
          )}
        </div>
      )}
      <Button type="submit" size="lg" disabled={enCours}>
        {enCours ? t("envoiEnCours") : t("envoyer")}
      </Button>
    </form>
  );
}
