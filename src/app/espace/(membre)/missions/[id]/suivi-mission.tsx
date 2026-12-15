"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { ChampTexte, ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { changerAutorisationIa, changerVisibiliteClient, clore, confierMission, enregistrerDates, rouvrir } from "@/lib/espace/actions-missions";
import { ETAT_REPOS, type EtatAction } from "@/lib/espace/etat";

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

export function DatesMission({ id, debut, fin }: { id: string; debut: string; fin: string }) {
  const t = useTranslations("espace.missions.fiche");
  const [etat, envoyer, enCours] = useActionState(enregistrerDates, ETAT_REPOS);
  const v = etat.valeurs ?? { date_debut: debut, date_fin: fin };
  return (
    <form action={envoyer} noValidate className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      <ResumeErreurs etat={etat} formulaire="dates" ordre={["date_debut", "date_fin"]} />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <ChampTexte nom="date_debut" type="date" libelle={t("dateDebut")} etat={etat} formulaire="dates" defaultValue={v.date_debut} />
        <ChampTexte nom="date_fin" type="date" libelle={t("dateFin")} etat={etat} formulaire="dates" defaultValue={v.date_fin} />
      </div>
      <div>
        <Button type="submit" variant="outline" disabled={enCours}>
          {t("enregistrerDates")}
        </Button>
      </div>
      <Retour etat={etat} succes={t("datesEnregistrees")} />
    </form>
  );
}

export function ConsultantMission({ id, consultant, membres, personne }: { id: string; consultant: string | null; membres: { id: string; nom: string }[]; personne: string }) {
  const t = useTranslations("espace.missions.fiche");
  const [etat, envoyer, enCours] = useActionState(confierMission, ETAT_REPOS);
  return (
    <form action={envoyer} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <label htmlFor="champ-consultant" className="font-medium">
        {t("assigner")}
      </label>
      <div className="flex flex-wrap gap-2">
        <select id="champ-consultant" name="consultant_id" defaultValue={consultant ?? ""} className="h-10 min-w-0 rounded-lg border border-input bg-white px-2">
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
      <Retour etat={etat} succes={t("consultantEnregistre")} />
    </form>
  );
}

export function ClotureMission({ id }: { id: string }) {
  const t = useTranslations("espace.missions.fiche");
  const erreurs = useTranslations("espace.erreurs.cloture");
  const [etat, envoyer, enCours] = useActionState(clore, ETAT_REPOS);
  const v = etat.valeurs ?? {};
  const erreurMotif = etat.erreurs?.motif;
  return (
    <form key={JSON.stringify(etat)} action={envoyer} noValidate className="flex flex-col gap-3">
      <input type="hidden" name="id" value={id} />
      <ResumeErreurs etat={etat} formulaire="cloture" ordre={["etat", "motif"]} />
      <fieldset>
        <legend className="font-medium">{t("cloreLegende")}</legend>
        <div className="mt-2 flex flex-wrap gap-4">
          {(["terminee", "abandonnee"] as const).map((e) => (
            <div key={e} className="flex items-center gap-2">
              <input id={`champ-etat-${e}`} type="radio" name="etat" value={e} defaultChecked={(v.etat || "terminee") === e} className="size-5" />
              <label htmlFor={`champ-etat-${e}`}>{t(e)}</label>
            </div>
          ))}
        </div>
      </fieldset>
      <div>
        <Label htmlFor="champ-motif" className="text-base">
          {t("motifLibelle")}
        </Label>
        <p id="aide-motif" className="mt-1 text-sm text-muted-foreground">
          {t("motifAide")}
        </p>
        <Textarea
          id="champ-motif"
          name="motif"
          rows={3}
          maxLength={2000}
          defaultValue={v.motif ?? ""}
          aria-invalid={erreurMotif ? true : undefined}
          aria-describedby={erreurMotif ? "aide-motif erreur-motif" : "aide-motif"}
          className="mt-2"
        />
        {erreurMotif && (
          <p id="erreur-motif" className="mt-1 text-sm text-destructive">
            {erreurs("motif")}
          </p>
        )}
      </div>
      <div>
        <Button type="submit" variant="outline" disabled={enCours}>
          {t("clore")}
        </Button>
      </div>
      <Retour etat={etat} />
    </form>
  );
}

export function ReouvertureMission({ id }: { id: string }) {
  const t = useTranslations("espace.missions.fiche");
  const [etat, envoyer, enCours] = useActionState(rouvrir, ETAT_REPOS);
  return (
    <form action={envoyer} className="flex flex-col gap-2">
      <input type="hidden" name="id" value={id} />
      <div>
        <Button type="submit" variant="outline" disabled={enCours}>
          {t("rouvrir")}
        </Button>
      </div>
      <Retour etat={etat} succes={t("rouverte")} />
    </form>
  );
}

/** Case « Visible par le client » : ouvre la mission dans l'espace de l'institution. */
export function VisibiliteClient({ id, visible }: { id: string; visible: boolean }) {
  const t = useTranslations("espace.missions.visibilite");
  const [etat, envoyer, enCours] = useActionState(changerVisibiliteClient, ETAT_REPOS);
  return (
    <form action={envoyer} className="flex flex-col gap-3">
      <input type="hidden" name="mission_id" value={id} />
      <div className="flex items-start gap-2">
        <input id="visible-client" type="checkbox" name="visible" value="oui" defaultChecked={visible} aria-describedby="aide-visible-client" className="mt-1 size-5 shrink-0" />
        <div>
          <Label htmlFor="visible-client" className="text-base">
            {t("case")}
          </Label>
          <p id="aide-visible-client" className="mt-1 text-sm text-muted-foreground">
            {t("aide")}
          </p>
        </div>
      </div>
      <div>
        <Button type="submit" variant="outline" disabled={enCours}>
          {t("enregistrer")}
        </Button>
      </div>
      <Retour etat={etat} succes={t("enregistree")} />
    </form>
  );
}

/** Accord de l'administration (après accord du client) pour demander un premier jet à l'IA. */
export function AutorisationIa({ id, autorisee }: { id: string; autorisee: boolean }) {
  const t = useTranslations("espace.missions.ia");
  const [etat, envoyer, enCours] = useActionState(changerAutorisationIa, ETAT_REPOS);
  return (
    <form action={envoyer} className="flex flex-col gap-3">
      <input type="hidden" name="mission_id" value={id} />
      <div className="flex items-start gap-2">
        <input id="ia-autorisee" type="checkbox" name="autorisee" value="oui" defaultChecked={autorisee} aria-describedby="aide-ia-autorisee" className="mt-1 size-5 shrink-0" />
        <div>
          <Label htmlFor="ia-autorisee" className="text-base">
            {t("case")}
          </Label>
          <p id="aide-ia-autorisee" className="mt-1 text-sm text-muted-foreground">
            {t("aide")}
          </p>
        </div>
      </div>
      <div>
        <Button type="submit" variant="outline" disabled={enCours}>
          {t("enregistrer")}
        </Button>
      </div>
      <Retour etat={etat} succes={t("enregistree")} />
    </form>
  );
}
