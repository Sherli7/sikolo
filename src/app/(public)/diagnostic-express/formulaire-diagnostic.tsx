"use client";

import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TYPES_SITE } from "@/lib/diagnostic/types-site";
import { analyserSite, type EtatDiagnostic } from "./actions";
import { envoyerSansEtat } from "./envoi";
import { Resultat } from "./resultat";

const ETAT_REPOS: EtatDiagnostic = { statut: "repos" };
const ENVOYER = envoyerSansEtat(analyserSite);

export function FormulaireDiagnostic() {
  const t = useTranslations("diagnostic.page");
  const [etat, envoyer, enCours] = useActionState<EtatDiagnostic, FormData>(ENVOYER, ETAT_REPOS);
  const champ = useRef<HTMLInputElement>(null);
  const champType = useRef<HTMLSelectElement>(null);
  const alerte = useRef<HTMLDivElement>(null);
  const titreResultat = useRef<HTMLHeadingElement>(null);

  const erreurDeChamp = etat.statut === "erreur" && etat.champ === "adresse";
  const erreurDeType = etat.statut === "erreur" && etat.champ === "type";
  useEffect(() => {
    if (etat.statut === "ok") titreResultat.current?.focus();
    else if (erreurDeChamp) champ.current?.focus();
    else if (erreurDeType) champType.current?.focus();
    else if (etat.statut === "erreur") alerte.current?.focus();
  }, [etat, erreurDeChamp, erreurDeType]);

  return (
    <div className="space-y-12">
      <form key={etat.envoi ?? 0} action={envoyer} noValidate className="max-w-2xl space-y-4">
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
        <div>
          <Label htmlFor="champ-type" className="text-base">
            {t("champType")}
          </Label>
          <p id="aide-type" className="mt-1 text-sm">
            {t("aideType")}
          </p>
          <select
            ref={champType}
            id="champ-type"
            name="type"
            required
            defaultValue={etat.typeSaisi ?? ""}
            aria-invalid={erreurDeType ? true : undefined}
            aria-describedby={erreurDeType ? "aide-type erreur-type" : "aide-type"}
            className="mt-2 h-11 w-full rounded-md border border-input bg-white px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive"
          >
            <option value="">{t("choisirType")}</option>
            {TYPES_SITE.map((type) => (
              <option key={type} value={type}>
                {t(`types.${type}`)}
              </option>
            ))}
          </select>
          {erreurDeType && (
            <p id="erreur-type" className="mt-1 text-sm text-destructive">
              {t("erreurs.type")}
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

      {etat.statut === "erreur" && !erreurDeChamp && !erreurDeType && (
        <div ref={alerte} tabIndex={-1} role="alert" className="max-w-2xl rounded-lg border-2 border-destructive bg-white p-5 outline-none">
          <h2 className="text-lg font-semibold">{t("erreurTitre")}</h2>
          <p className="mt-1">{t(`erreurs.${etat.message}`)}</p>
        </div>
      )}

      {etat.statut === "ok" && <Resultat resultat={etat} refTitre={titreResultat} />}
    </div>
  );
}
