"use client";

import { useActionState, useEffect, useRef } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ETAT_INITIAL, type EtatFormulaire } from "@/lib/demande/traiter";
import { estTypeSite } from "@/lib/diagnostic/types-site";
import { SLUGS_POLES, type SlugPole } from "@/lib/types-publics";
import type { ChampDemande } from "@/lib/validation/demande";
import { soumettreDemande } from "./actions";

type ChampTexte = {
  nom: Exclude<ChampDemande, "pole" | "consentement" | "besoin">;
  type: "text" | "email" | "tel";
  autoComplete: string;
};

const CHAMPS_TEXTE: ChampTexte[] = [
  { nom: "institution", type: "text", autoComplete: "organization" },
  { nom: "nom", type: "text", autoComplete: "name" },
  { nom: "fonction", type: "text", autoComplete: "organization-title" },
  { nom: "email", type: "email", autoComplete: "email" },
  { nom: "telephone", type: "tel", autoComplete: "tel" },
];

const ORDRE_ERREURS: ChampDemande[] = ["institution", "nom", "fonction", "email", "telephone", "besoin", "pole", "consentement"];

export function FormulaireDemande() {
  const t = useTranslations("contact");
  const poles = useTranslations("poles.liste");
  const typesSite = useTranslations("diagnostic.page.types");
  const [etat, envoyer, enCours] = useActionState<EtatFormulaire, FormData>(soumettreDemande, ETAT_INITIAL);
  const debut = useRef<number | null>(null);
  const duree = useRef<HTMLInputElement>(null);
  const resume = useRef<HTMLDivElement>(null);
  const accuse = useRef<HTMLDivElement>(null);
  const selectPole = useRef<HTMLSelectElement>(null);
  const champBesoin = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    debut.current = performance.now();
    // Présélection depuis ?pole= (liens de la page des pôles), sans écraser un choix déjà fait.
    const pole = new URLSearchParams(window.location.search).get("pole");
    if (selectPole.current && selectPole.current.value === "" && SLUGS_POLES.includes(pole as SlugPole)) {
      selectPole.current.value = pole as string;
    }
    // Venue du diagnostic express (?site=&type=) : l'adresse analysée et le type choisi amorcent le besoin, sans écraser une saisie.
    const parametres = new URLSearchParams(window.location.search);
    const site = parametres.get("site");
    if (site && site.length <= 300 && /^https?:\/\/[^\s]+$/i.test(site) && champBesoin.current && champBesoin.current.value === "") {
      const type = parametres.get("type");
      const lignes = [t("siteAnalyse", { adresse: site })];
      if (estTypeSite(type)) lignes.push(t("typeAnalyse", { type: typesSite(type) }));
      champBesoin.current.value = lignes.join("\n");
    }
  }, [t, typesSite]);

  useEffect(() => {
    if (etat.statut === "succes") accuse.current?.focus();
    if (etat.statut === "erreur") resume.current?.focus();
  }, [etat]);

  if (etat.statut === "succes") {
    return (
      <div ref={accuse} tabIndex={-1} role="status" className="rounded-lg border-2 border-bleu bg-white p-8 outline-none">
        <h2 className="text-2xl font-semibold">{t("succesTitre")}</h2>
        <p className="mt-3 max-w-[60ch] leading-relaxed">{t("succesTexte")}</p>
      </div>
    );
  }

  const v = etat.valeurs ?? {};
  const erreurs = etat.erreurs ?? {};
  const champsEnErreur = ORDRE_ERREURS.filter((c) => erreurs[c]);
  const aide = (champ: ChampDemande, extra?: string) =>
    [erreurs[champ] ? `erreur-${champ}` : null, extra].filter(Boolean).join(" ") || undefined;

  return (
    <form
      // Une nouvelle clé à chaque réponse remonte les champs avec la saisie renvoyée par le serveur.
      key={JSON.stringify(etat)}
      action={envoyer}
      onSubmit={() => {
        if (duree.current && debut.current !== null) {
          duree.current.value = String(Math.round(performance.now() - debut.current));
        }
      }}
      noValidate
      className="space-y-6"
    >
      {etat.statut === "erreur" && (
        <div
          ref={resume}
          tabIndex={-1}
          role="alert"
          className="rounded-lg border-2 border-destructive bg-white p-5 outline-none"
        >
          <h2 className="text-lg font-semibold">{t("erreurTitre")}</h2>
          <p className="mt-1">{etat.message === "limite" ? t("erreurLimite") : etat.message === "serveur" ? t("erreurServeur") : t("erreurChamps")}</p>
          {champsEnErreur.length > 0 && (
            <ul className="mt-3 list-disc space-y-1 pl-5">
              {champsEnErreur.map((c) => (
                <li key={c}>
                  <a href={`#champ-${c}`} className="text-destructive underline">
                    {t(`erreurs.${c}`)}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <p className="text-sm">{t("champsObligatoires")}</p>

      {/* Champ piège : invisible pour les personnes, rempli par certains robots. */}
      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label htmlFor="champ-site_web">Site web</label>
        <input id="champ-site_web" name="site_web" type="text" tabIndex={-1} autoComplete="off" defaultValue="" />
      </div>
      <input ref={duree} type="hidden" name="duree" defaultValue="" />

      <div className="grid gap-6 sm:grid-cols-2">
        {CHAMPS_TEXTE.map(({ nom, type, autoComplete }) => (
          <div key={nom} className={nom === "institution" ? "sm:col-span-2" : undefined}>
            <Label htmlFor={`champ-${nom}`} className="text-base">
              {t(`champs.${nom}`)}
            </Label>
            <Input
              id={`champ-${nom}`}
              name={nom}
              type={type}
              autoComplete={autoComplete}
              required
              defaultValue={v[nom] ?? ""}
              aria-invalid={erreurs[nom] ? true : undefined}
              aria-describedby={aide(nom)}
              className="mt-2 h-11 bg-white text-base md:text-base"
            />
            {erreurs[nom] && (
              <p id={`erreur-${nom}`} className="mt-1 text-sm text-destructive">
                {t(`erreurs.${nom}`)}
              </p>
            )}
          </div>
        ))}
      </div>

      <div>
        <Label htmlFor="champ-pole" className="text-base">
          {t("champs.pole")}
        </Label>
        <select
          ref={selectPole}
          id="champ-pole"
          name="pole"
          defaultValue={v.pole ?? ""}
          aria-invalid={erreurs.pole ? true : undefined}
          aria-describedby={aide("pole")}
          className="mt-2 h-11 w-full rounded-lg border border-input bg-white px-3 text-base focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <option value="">{t("champs.poleVide")}</option>
          {SLUGS_POLES.map((slug) => (
            <option key={slug} value={slug}>
              {poles(`${slug}.libelle`)}
            </option>
          ))}
        </select>
        {erreurs.pole && (
          <p id="erreur-pole" className="mt-1 text-sm text-destructive">
            {t("erreurs.pole")}
          </p>
        )}
      </div>

      <div>
        <Label htmlFor="champ-besoin" className="text-base">
          {t("champs.besoin")}
        </Label>
        <p id="aide-besoin" className="mt-1 text-sm">
          {t("champs.besoinAide")}
        </p>
        <Textarea
          ref={champBesoin}
          id="champ-besoin"
          name="besoin"
          required
          rows={6}
          defaultValue={v.besoin ?? ""}
          aria-invalid={erreurs.besoin ? true : undefined}
          aria-describedby={aide("besoin", "aide-besoin")}
          className="mt-2 bg-white text-base"
        />
        {erreurs.besoin && (
          <p id="erreur-besoin" className="mt-1 text-sm text-destructive">
            {t("erreurs.besoin")}
          </p>
        )}
      </div>

      <div>
        <div className="flex items-start gap-3">
          <input
            id="champ-consentement"
            name="consentement"
            type="checkbox"
            required
            defaultChecked={v.consentement === "on"}
            aria-invalid={erreurs.consentement ? true : undefined}
            aria-describedby={aide("consentement")}
            className="mt-1 size-5 shrink-0 accent-bleu-fonce"
          />
          <Label htmlFor="champ-consentement" className="block text-base leading-relaxed font-normal">
            {t("champs.consentement")}
          </Label>
        </div>
        <p className="mt-2 pl-8 text-sm">
          <Link href="/confidentialite" className="text-bleu-fonce underline">
            {t("lienConfidentialite")}
          </Link>
        </p>
        {erreurs.consentement && (
          <p id="erreur-consentement" className="mt-1 pl-8 text-sm text-destructive">
            {t("erreurs.consentement")}
          </p>
        )}
      </div>

      <Button type="submit" size="lg" disabled={enCours} className="h-11 px-6 text-base">
        {enCours ? t("envoiEnCours") : t("envoyer")}
      </Button>
    </form>
  );
}
