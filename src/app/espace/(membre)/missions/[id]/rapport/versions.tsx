"use client";

import { useActionState, useEffect, useEffectEvent, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { useAnnonce } from "@/components/espace/annonce";
import { Retour, SuppressionConfirmee } from "@/components/espace/audit-commun";
import { ChampTexte, ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { mettreADisposition, noterEnvoi, retirerMiseADisposition, supprimerEnvoi } from "@/lib/audit/actions-rapport";
import { aujourdhuiADouala } from "@/lib/audit/constantes";
import { ETAT_REPOS } from "@/lib/espace/etat";
import { formaterDate, formaterDateHeure } from "@/lib/espace/format";

export type VersionListee = {
  id: string;
  version: number;
  genere_le: string;
  auteur: string | null;
  taille: number;
  url: string | null;
  envois: { id: string; envoye_le: string; destinataire: string }[];
  disponibleDepuis: string | null;
};

function FormulaireEnvoi({ rapportId, onFini }: { rapportId: string; onFini: (note: boolean) => void }) {
  const t = useTranslations("espace.rapport.versions");
  const [etat, envoyer, enCours] = useActionState(noterEnvoi, ETAT_REPOS);
  const prefixe = `envoi-${rapportId}-`;
  const zone = useRef<HTMLFormElement>(null);
  const fini = useEffectEvent(() => onFini(true));
  useEffect(() => {
    if (etat.statut === "succes") fini();
  }, [etat]);
  useEffect(() => {
    zone.current?.querySelector<HTMLInputElement>("input[type=date]")?.focus();
  }, []);
  const v = etat.valeurs ?? { envoye_le: aujourdhuiADouala(new Date()), destinataire: "" };
  return (
    <form ref={zone} action={envoyer} noValidate className="mt-3 flex flex-col gap-3 rounded-lg border border-border bg-creme p-4">
      <input type="hidden" name="rapport_id" value={rapportId} />
      <ResumeErreurs etat={etat} formulaire="envoi" ordre={["envoye_le", "destinataire"]} prefixe={prefixe} />
      <div className="grid gap-3 sm:grid-cols-2">
        <ChampTexte nom="envoye_le" type="date" libelle={t("date")} etat={etat} formulaire="envoi" prefixe={prefixe} defaultValue={v.envoye_le} max={aujourdhuiADouala(new Date())} />
        <ChampTexte nom="destinataire" libelle={t("destinataire")} aide={t("destinataireAide")} etat={etat} formulaire="envoi" prefixe={prefixe} defaultValue={v.destinataire} maxLength={300} />
      </div>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" disabled={enCours}>
          {t("noter")}
        </Button>
        <Button type="button" variant="outline" onClick={() => onFini(false)}>
          {t("annuler")}
        </Button>
      </div>
      <Retour etat={etat} />
    </form>
  );
}

/** Disponibilité de la version dans l'espace du client : mise à disposition, ou retrait confirmé. */
function MiseADisposition({ version: v, peutPublier }: { version: VersionListee; peutPublier: boolean }) {
  const t = useTranslations("espace.rapport.versions");
  const [etat, envoyer, enCours] = useActionState(mettreADisposition, ETAT_REPOS);
  const annoncer = useAnnonce();
  const idBouton = `disposer-${v.id}`;
  return (
    <div className="mt-3 flex flex-col gap-2 border-t border-border pt-3">
      <p className="font-medium">{v.disponibleDepuis ? t("disponibleDepuis", { date: formaterDateHeure(v.disponibleDepuis) }) : t("pasDisponible")}</p>
      {peutPublier &&
        (v.disponibleDepuis ? (
          <SuppressionConfirmee
            action={retirerMiseADisposition}
            id={v.id}
            libelle={t("retirerClient")}
            confirmer={t("confirmerRetraitClient")}
            avertissement={t("avertissementRetraitClient")}
            apresSuppression={() => annoncer(t("retiree"), () => document.getElementById(idBouton))}
          />
        ) : (
          <form action={envoyer}>
            <input type="hidden" name="rapport_id" value={v.id} />
            <Button id={idBouton} type="submit" variant="outline" disabled={enCours}>
              {t("mettreADisposition")}
            </Button>
          </form>
        ))}
      <Retour etat={etat} succes={v.disponibleDepuis ? t("disponible") : undefined} />
    </div>
  );
}

/** Une version finale : téléchargement, envois notés, et (mission ouverte) nouvel envoi ou retrait d'un envoi. */
export function CarteVersion({ version: v, ouvert, peutPublier }: { version: VersionListee; ouvert: boolean; peutPublier: boolean }) {
  const t = useTranslations("espace.rapport.versions");
  const [saisie, setSaisie] = useState(false);
  const [annonce, setAnnonce] = useState("");
  const bouton = useRef<HTMLButtonElement>(null);
  const titre = `version-${v.id}`;
  const fermer = (message?: string) => {
    setSaisie(false);
    setAnnonce(message ?? "");
    requestAnimationFrame(() => bouton.current?.focus());
  };
  return (
    <article aria-labelledby={titre} className="rounded-lg border border-border bg-white p-4">
      <h3 id={titre} data-version={v.version} tabIndex={-1} className="text-lg font-semibold outline-offset-4">
        {t("version", { version: v.version })}
      </h3>
      <p className="mt-1 text-sm">{t("meta", { date: formaterDateHeure(v.genere_le), auteur: v.auteur ?? t("auteurInconnu"), taille: Math.max(1, Math.round(v.taille / 1024)) })}</p>
      {v.url && (
        <p className="mt-2">
          <a href={v.url} className="font-semibold text-bleu-fonce underline underline-offset-4">
            {t("telecharger", { version: v.version })}
          </a>
        </p>
      )}
      {v.envois.length === 0 ? (
        <p className="mt-3 font-medium">{t("pasEnvoyee")}</p>
      ) : (
        <ul aria-label={t("envois", { version: v.version })} className="mt-3 flex flex-col gap-2">
          {v.envois.map((e) => (
            <li key={e.id} className="flex flex-wrap items-start gap-x-4 gap-y-2">
              <span className="break-words">{t("envoyee", { date: formaterDate(e.envoye_le), destinataire: e.destinataire })}</span>
              {ouvert && <SuppressionConfirmee action={supprimerEnvoi} id={e.id} libelle={t("retirer")} confirmer={t("confirmerRetrait")} avertissement={t("avertissementRetrait")} />}
            </li>
          ))}
        </ul>
      )}
      {ouvert &&
        (saisie ? (
          <FormulaireEnvoi rapportId={v.id} onFini={(note) => fermer(note ? t("envoiNote") : undefined)} />
        ) : (
          <Button ref={bouton} type="button" variant="outline" className="mt-3" onClick={() => setSaisie(true)}>
            {t("marquer")}
          </Button>
        ))}
      <p role="status" className="mt-2 text-sm">
        {annonce}
      </p>
      <MiseADisposition version={v} peutPublier={peutPublier} />
    </article>
  );
}
