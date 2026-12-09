"use client";

import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { ChampTexte, ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";
import { TYPES_INSTITUTION } from "@/lib/espace/parcours";
import { ajouterContact, creerInstitution, modifierContact, modifierInstitution, supprimerContact } from "./actions";

export type ValeursInstitution = { nom: string; sigle: string; type: string; ville: string; pays: string; site_web: string };
export type ValeursContact = { nom: string; fonction: string; email: string; telephone: string; est_decideur: boolean };

function MessageGlobal({ etat, succes }: { etat: EtatAction; succes?: string }) {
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

/** Création ou modification d'une institution (administration). */
export function FormulaireInstitution({ id, initiales }: { id?: string; initiales?: ValeursInstitution }) {
  const t = useTranslations("espace.institutions");
  const types = useTranslations("espace.typesInstitution");
  const erreurs = useTranslations("espace.erreurs.institution");
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(id ? modifierInstitution : creerInstitution, ETAT_REPOS);
  const v: Partial<ValeursInstitution> = etat.statut === "erreur" ? (etat.valeurs ?? {}) : (initiales ?? {});
  const p = id ? "institution-" : "";
  const erreurType = etat.erreurs?.type;

  return (
    <form key={JSON.stringify(etat)} action={envoyer} noValidate className="space-y-5">
      {id && <input type="hidden" name="id" value={id} />}
      <ResumeErreurs etat={etat} formulaire="institution" prefixe={p} ordre={["nom", "sigle", "type", "ville", "pays", "site_web"]} />
      <div className="grid gap-5 md:grid-cols-2">
        <ChampTexte prefixe={p} nom="nom" libelle={t("champs.nom")} required etat={etat} formulaire="institution" defaultValue={v.nom ?? ""} />
        <ChampTexte prefixe={p} nom="sigle" libelle={t("champs.sigle")} etat={etat} formulaire="institution" defaultValue={v.sigle ?? ""} />
        <div>
          <Label htmlFor={`${p}champ-type`} className="text-base">
            {t("champs.type")}
          </Label>
          <select
            id={`${p}champ-type`}
            name="type"
            defaultValue={v.type || "universite"}
            aria-invalid={erreurType ? true : undefined}
            aria-describedby={erreurType ? `${p}erreur-type` : undefined}
            className="mt-2 h-11 w-full rounded-md border border-input bg-white px-3 text-base"
          >
            {TYPES_INSTITUTION.map((ty) => (
              <option key={ty} value={ty}>
                {types(ty)}
              </option>
            ))}
          </select>
          {erreurType && (
            <p id={`${p}erreur-type`} className="mt-1 text-sm text-destructive">
              {erreurs("type")}
            </p>
          )}
        </div>
        <ChampTexte prefixe={p} nom="ville" libelle={t("champs.ville")} etat={etat} formulaire="institution" defaultValue={v.ville ?? ""} />
        <ChampTexte prefixe={p} nom="pays" libelle={t("champs.pays")} required etat={etat} formulaire="institution" defaultValue={v.pays || "Cameroun"} />
        <ChampTexte
          prefixe={p}
          nom="site_web"
          type="url"
          libelle={t("champs.site_web")}
          aide={t("champs.siteWebAide")}
          etat={etat}
          formulaire="institution"
          defaultValue={v.site_web ?? ""}
        />
      </div>
      <Button type="submit" disabled={enCours}>
        {id ? t("enregistrer") : t("creer")}
      </Button>
      <MessageGlobal etat={etat} succes={t("enregistree")} />
    </form>
  );
}

/** Ajout (institutionId) ou modification (id) d'un contact (administration). */
export function FormulaireContact({ institutionId, id, initiales, titre }: { institutionId?: string; id?: string; initiales?: ValeursContact; titre: string }) {
  const t = useTranslations("espace.institutions.contacts");
  const [etat, envoyer, enCours] = useActionState<EtatAction, FormData>(id ? modifierContact : ajouterContact, ETAT_REPOS);
  const ref = useRef<HTMLFormElement>(null);
  const p = id ? `contact-${id}-` : "contact-";
  const v = etat.statut === "erreur" ? (etat.valeurs ?? {}) : id ? { ...initiales, est_decideur: initiales?.est_decideur ? "on" : "" } : {};

  useEffect(() => {
    if (etat.statut === "succes" && !id) ref.current?.reset();
  }, [etat, id]);

  return (
    <form ref={ref} key={etat.statut === "erreur" ? JSON.stringify(etat) : undefined} action={envoyer} noValidate aria-label={titre} className="space-y-4">
      {institutionId && <input type="hidden" name="institution_id" value={institutionId} />}
      {id && <input type="hidden" name="id" value={id} />}
      <ResumeErreurs etat={etat} formulaire="contact" prefixe={p} ordre={["nom", "fonction", "email", "telephone"]} />
      <div className="grid gap-4 md:grid-cols-2">
        <ChampTexte prefixe={p} nom="nom" libelle={t("nom")} required autoComplete="off" etat={etat} formulaire="contact" defaultValue={String(v.nom ?? "")} />
        <ChampTexte prefixe={p} nom="fonction" libelle={t("fonction")} autoComplete="off" etat={etat} formulaire="contact" defaultValue={String(v.fonction ?? "")} />
        <ChampTexte prefixe={p} nom="email" type="email" libelle={t("email")} autoComplete="off" etat={etat} formulaire="contact" defaultValue={String(v.email ?? "")} />
        <ChampTexte prefixe={p} nom="telephone" type="tel" libelle={t("telephone")} autoComplete="off" etat={etat} formulaire="contact" defaultValue={String(v.telephone ?? "")} />
      </div>
      <div className="flex items-center gap-2">
        <input id={`${p}champ-est_decideur`} type="checkbox" name="est_decideur" defaultChecked={v.est_decideur === "on"} className="size-5" />
        <label htmlFor={`${p}champ-est_decideur`}>{t("estDecideur")}</label>
      </div>
      <Button type="submit" variant={id ? "outline" : "default"} disabled={enCours}>
        {id ? t("enregistrer") : t("ajouter")}
      </Button>
      <MessageGlobal etat={etat} succes={id ? t("enregistre") : t("ajoute")} />
    </form>
  );
}

export function SuppressionContact({ id, nom }: { id: string; nom: string }) {
  const t = useTranslations("espace.institutions.contacts");
  const [etat, envoyer, enCours] = useActionState(supprimerContact, ETAT_REPOS);
  return (
    <form action={envoyer}>
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="outline"
        size="sm"
        disabled={enCours}
        aria-label={`${t("supprimer")} ${nom}`}
        onClick={(e) => {
          if (!window.confirm(t("confirmerSuppression", { nom }))) e.preventDefault();
        }}
      >
        {t("supprimer")}
      </Button>
      <MessageGlobal etat={etat} />
    </form>
  );
}
