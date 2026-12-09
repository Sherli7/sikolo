"use client";

import { useActionState, useEffect, useRef } from "react";
import { useTranslations } from "next-intl";
import { ChampTexte, ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";
import {
  ajouterPrestation,
  enregistrerAffichage,
  enregistrerCoordonnees,
  enregistrerReseau,
  enregistrerTarif,
  retirerPrestation,
  supprimerReseau,
} from "./actions";

const UNITES = ["forfait", "jour", "session", "mois"] as const;

function Retour({ etat, succes }: { etat: EtatAction; succes?: string }) {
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

function ChampUnite({ prefixe, defaut }: { prefixe: string; defaut: string }) {
  const t = useTranslations("espace.parametres");
  return (
    <div>
      <Label htmlFor={`${prefixe}champ-unite`} className="text-base">
        {t("tarifs.unite")}
      </Label>
      <select id={`${prefixe}champ-unite`} name="unite" defaultValue={defaut} className="mt-2 h-11 w-full rounded-md border border-input bg-white px-3 text-base">
        {UNITES.map((u) => (
          <option key={u} value={u}>
            {t(`unites.${u}`)}
          </option>
        ))}
      </select>
    </div>
  );
}

export function FormulaireCoordonnees({ initiales }: { initiales: { email_contact: string; telephone: string; adresse: string } }) {
  const t = useTranslations("espace.parametres.coordonnees");
  const [etat, envoyer, enCours] = useActionState(enregistrerCoordonnees, ETAT_REPOS);
  const v = etat.valeurs ?? initiales;
  return (
    <form action={envoyer} noValidate className="space-y-4">
      <ResumeErreurs etat={etat} formulaire="coordonnees" prefixe="coordonnees-" ordre={["email_contact", "telephone", "adresse"]} />
      <div className="grid gap-4 md:grid-cols-2">
        <ChampTexte prefixe="coordonnees-" nom="email_contact" type="email" libelle={t("email_contact")} etat={etat} formulaire="coordonnees" defaultValue={v.email_contact} />
        <ChampTexte prefixe="coordonnees-" nom="telephone" type="tel" libelle={t("telephone")} etat={etat} formulaire="coordonnees" defaultValue={v.telephone} />
      </div>
      <ChampTexte prefixe="coordonnees-" nom="adresse" libelle={t("adresse")} etat={etat} formulaire="coordonnees" defaultValue={v.adresse} />
      <Button type="submit" disabled={enCours}>
        {t("enregistrer")}
      </Button>
      <Retour etat={etat} succes={t("enregistrees")} />
    </form>
  );
}

export function FormulaireAffichage({ afficher }: { afficher: boolean }) {
  const t = useTranslations("espace.parametres.affichage");
  const [etat, envoyer, enCours] = useActionState(enregistrerAffichage, ETAT_REPOS);
  return (
    <form action={envoyer} className="space-y-3">
      <div className="flex items-center gap-2">
        <input id="champ-afficher_tarifs" type="checkbox" name="afficher_tarifs" defaultChecked={afficher} className="size-5" />
        <label htmlFor="champ-afficher_tarifs" className="font-medium">
          {t("case")}
        </label>
      </div>
      <Button type="submit" variant="outline" disabled={enCours}>
        {t("enregistrer")}
      </Button>
      <Retour etat={etat} succes={etat.message === "affiches" ? t("affiches") : t("masques")} />
    </form>
  );
}

type Tarif = { id: string; montant_min: number | null; montant_max: number | null; unite: string; note: string | null; prestation: string | null; ordre: number };

export function FormulaireTarif({ tarif, nom }: { tarif: Tarif; nom: string }) {
  const t = useTranslations("espace.parametres");
  const [etat, envoyer, enCours] = useActionState(enregistrerTarif, ETAT_REPOS);
  const p = `tarif-${tarif.id}-`;
  const v = etat.valeurs ?? {
    montant_min: tarif.montant_min?.toString() ?? "",
    montant_max: tarif.montant_max?.toString() ?? "",
    unite: tarif.unite,
    note: tarif.note ?? "",
    prestation: tarif.prestation ?? "",
    ordre: String(tarif.ordre),
  };
  return (
    <form action={envoyer} noValidate className="space-y-3">
      <input type="hidden" name="id" value={tarif.id} />
      <fieldset className="space-y-3">
        <legend className="font-semibold">{nom}</legend>
        <ResumeErreurs etat={etat} formulaire="tarif" prefixe={p} ordre={["prestation", "montant_min", "montant_max", "note", "ordre"]} />
        {tarif.prestation !== null && <ChampTexte prefixe={p} nom="prestation" libelle={t("prestations.libelle")} etat={etat} formulaire="tarif" defaultValue={v.prestation} />}
        <div className="grid gap-3 sm:grid-cols-3">
          <ChampTexte prefixe={p} nom="montant_min" inputMode="numeric" libelle={t("tarifs.montant_min")} etat={etat} formulaire="tarif" defaultValue={v.montant_min} />
          <ChampTexte prefixe={p} nom="montant_max" inputMode="numeric" libelle={t("tarifs.montant_max")} etat={etat} formulaire="tarif" defaultValue={v.montant_max} />
          <ChampUnite prefixe={p} defaut={v.unite} />
        </div>
        <ChampTexte prefixe={p} nom="note" libelle={t("tarifs.note")} etat={etat} formulaire="tarif" defaultValue={v.note} />
        {tarif.prestation !== null && (
          <ChampTexte prefixe={p} nom="ordre" inputMode="numeric" libelle={t("tarifs.ordre")} etat={etat} formulaire="tarif" defaultValue={v.ordre} />
        )}
      </fieldset>
      <Button type="submit" variant="outline" size="sm" disabled={enCours} aria-label={`${t("tarifs.enregistrer")} : ${nom}`}>
        {t("tarifs.enregistrer")}
      </Button>
      <Retour etat={etat} succes={t("tarifs.enregistre")} />
    </form>
  );
}

export function RetraitPrestation({ id, nom }: { id: string; nom: string }) {
  const t = useTranslations("espace.parametres.prestations");
  const [etat, envoyer, enCours] = useActionState(retirerPrestation, ETAT_REPOS);
  return (
    <form action={envoyer}>
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="outline"
        size="sm"
        disabled={enCours}
        aria-label={`${t("retirer")} : ${nom}`}
        onClick={(e) => {
          if (!window.confirm(t("confirmerRetrait", { nom }))) e.preventDefault();
        }}
      >
        {t("retirer")}
      </Button>
      <Retour etat={etat} />
    </form>
  );
}

export function FormulairePrestation() {
  const t = useTranslations("espace.parametres");
  const [etat, envoyer, enCours] = useActionState(ajouterPrestation, ETAT_REPOS);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (etat.statut === "succes") ref.current?.reset();
  }, [etat]);
  const p = "prestation-nouvelle-";
  const v = etat.statut === "erreur" ? (etat.valeurs ?? {}) : {};
  return (
    <form ref={ref} action={envoyer} noValidate aria-label={t("prestations.ajouterTitre")} className="space-y-3">
      <ResumeErreurs etat={etat} formulaire="tarif" prefixe={p} ordre={["prestation", "montant_min", "montant_max"]} />
      <ChampTexte prefixe={p} nom="prestation" libelle={t("prestations.libelle")} etat={etat} formulaire="tarif" defaultValue={v.prestation ?? ""} />
      <div className="grid gap-3 sm:grid-cols-3">
        <ChampTexte prefixe={p} nom="montant_min" inputMode="numeric" libelle={t("tarifs.montant_min")} etat={etat} formulaire="tarif" defaultValue={v.montant_min ?? ""} />
        <ChampTexte prefixe={p} nom="montant_max" inputMode="numeric" libelle={t("tarifs.montant_max")} etat={etat} formulaire="tarif" defaultValue={v.montant_max ?? ""} />
        <ChampUnite prefixe={p} defaut={v.unite || "forfait"} />
      </div>
      <Button type="submit" disabled={enCours}>
        {t("prestations.ajouter")}
      </Button>
      <Retour etat={etat} succes={t("prestations.ajoutee")} />
    </form>
  );
}

type Reseau = { id: string; plateforme: string; url: string; ordre: number; actif: boolean };

export function FormulaireReseau({ reseau, titre }: { reseau?: Reseau; titre: string }) {
  const t = useTranslations("espace.parametres.reseaux");
  const [etat, envoyer, enCours] = useActionState(enregistrerReseau, ETAT_REPOS);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (etat.statut === "succes" && !reseau) ref.current?.reset();
  }, [etat, reseau]);
  const p = `reseau-${reseau?.id ?? "nouveau"}-`;
  const v =
    etat.statut === "erreur" || (reseau && etat.valeurs)
      ? (etat.valeurs ?? {})
      : reseau
        ? { plateforme: reseau.plateforme, url: reseau.url, ordre: String(reseau.ordre), actif: reseau.actif ? "on" : "" }
        : { actif: "on" };
  return (
    <form ref={ref} action={envoyer} noValidate aria-label={titre} className="space-y-3">
      {reseau && <input type="hidden" name="id" value={reseau.id} />}
      <ResumeErreurs etat={etat} formulaire="reseau" prefixe={p} ordre={["plateforme", "url", "ordre"]} />
      <div className="grid gap-3 sm:grid-cols-[1fr_2fr_8rem]">
        <ChampTexte prefixe={p} nom="plateforme" libelle={t("plateforme")} etat={etat} formulaire="reseau" defaultValue={v.plateforme ?? ""} />
        <ChampTexte prefixe={p} nom="url" type="url" libelle={t("url")} aide={t("urlAide")} etat={etat} formulaire="reseau" defaultValue={v.url ?? ""} />
        <ChampTexte prefixe={p} nom="ordre" inputMode="numeric" libelle={t("ordre")} etat={etat} formulaire="reseau" defaultValue={v.ordre ?? "0"} />
      </div>
      <div className="flex items-center gap-2">
        <input id={`${p}champ-actif`} type="checkbox" name="actif" defaultChecked={v.actif === "on"} className="size-5" />
        <label htmlFor={`${p}champ-actif`}>{t("actif")}</label>
      </div>
      <Button type="submit" variant={reseau ? "outline" : "default"} size={reseau ? "sm" : "default"} disabled={enCours}>
        {reseau ? t("enregistrer") : t("ajouter")}
      </Button>
      <Retour etat={etat} succes={reseau ? t("enregistre") : t("ajoute")} />
    </form>
  );
}

export function SuppressionReseau({ id, nom }: { id: string; nom: string }) {
  const t = useTranslations("espace.parametres.reseaux");
  const [etat, envoyer, enCours] = useActionState(supprimerReseau, ETAT_REPOS);
  return (
    <form action={envoyer}>
      <input type="hidden" name="id" value={id} />
      <Button
        type="submit"
        variant="outline"
        size="sm"
        disabled={enCours}
        aria-label={`${t("supprimer")} : ${nom}`}
        onClick={(e) => {
          if (!window.confirm(t("confirmerSuppression", { nom }))) e.preventDefault();
        }}
      >
        {t("supprimer")}
      </Button>
      <Retour etat={etat} />
    </form>
  );
}
