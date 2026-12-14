"use client";

import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { analyserSite, type EtatDiagnostic } from "./actions";
import { Resultat } from "./resultat";

const ETAT_REPOS: EtatDiagnostic = { statut: "repos" };

export function FormulaireDiagnostic() {
  const t = useTranslations("diagnostic.page");
  const [etat, envoyer, enCours] = useActionState(analyserSite, ETAT_REPOS);
  const champ = useRef<HTMLInputElement>(null);
  const alerte = useRef<HTMLDivElement>(null);
  const titreResultat = useRef<HTMLHeadingElement>(null);

  const erreurDeChamp = etat.statut === "erreur" && etat.champ === "adresse";
  useEffect(() => {
    if (etat.statut === "ok") titreResultat.current?.focus();
    else if (erreurDeChamp) champ.current?.focus();
    else if (etat.statut === "erreur") alerte.current?.focus();
  }, [etat, erreurDeChamp]);

  return (
    <div className="space-y-12">
      <form key={JSON.stringify(etat)} action={envoyer} noValidate className="max-w-2xl space-y-4">
        <div>
          <Label htmlFor="champ-adresse" className="text-base">
            {t("champ")}
          </Label>
          <p id="aide-adresse" className="mt-1 text-sm">
            {t("aide")}
          </p>
          <Input
            ref={champ}
            id="champ-adresse"
            name="adresse"
            inputMode="url"
            autoComplete="url"
            spellCheck={false}
            defaultValue={etat.saisie ?? ""}
            aria-invalid={erreurDeChamp ? true : undefined}
            aria-describedby={erreurDeChamp ? "aide-adresse erreur-adresse" : "aide-adresse"}
            className="mt-2 h-11 bg-white text-base md:text-base"
          />
          {erreurDeChamp && (
            <p id="erreur-adresse" className="mt-1 text-sm text-destructive">
              {t(`erreurs.${etat.detail ?? "invalide"}`)}
            </p>
          )}
        </div>
        <Button type="submit" size="lg" disabled={enCours} className="h-auto min-h-11 px-5 py-2 text-base">
          {t("bouton")}
        </Button>
        <p role="status" className="text-sm">
          {enCours ? t("enCours") : ""}
        </p>
      </form>

      {etat.statut === "erreur" && !erreurDeChamp && (
        <div ref={alerte} tabIndex={-1} role="alert" className="max-w-2xl rounded-lg border-2 border-destructive bg-white p-5 outline-none">
          <h2 className="text-lg font-semibold">{t("erreurTitre")}</h2>
          <p className="mt-1">{t(`erreurs.${etat.message}`)}</p>
        </div>
      )}

      {etat.statut === "ok" && <Resultat resultat={etat} refTitre={titreResultat} />}
    </div>
  );
}
