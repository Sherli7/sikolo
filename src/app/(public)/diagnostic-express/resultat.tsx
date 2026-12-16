"use client";

import type { RefObject } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import type { Appreciation, Constat } from "@/lib/diagnostic/constats";
import type { ResultatDiagnostic } from "@/lib/diagnostic/diagnostiquer";
import { PlanCible } from "./plan-cible";

const APPRECIATIONS: Appreciation[] = ["appui", "limite", "a_noter", "non_verifie"];
const HORS_CHAMP = ["editorial", "identite", "autresPages", "organisation"] as const;
const STYLE: Record<Appreciation, string> = {
  appui: "border-bleu-fonce text-bleu-fonce",
  limite: "border-destructive text-destructive",
  a_noter: "border-beige-fonce text-texte",
  non_verifie: "border-texte/40 text-texte",
};

type Props = { resultat: ResultatDiagnostic & { statut: "ok" }; refTitre: RefObject<HTMLHeadingElement | null> };

export function Resultat({ resultat, refTitre }: Props) {
  const t = useTranslations("diagnostic");
  const p = useTranslations("diagnostic.page");
  const liste = new Intl.ListFormat("fr", { type: "conjunction" });
  const date = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short", timeZone: "Africa/Douala" }).format(
    new Date(resultat.analyseLe),
  );

  const texte = (c: Constat) => {
    const valeurs: Record<string, string | number> = { ...c.valeurs };
    for (const cle of ["plateformes", "doublons"]) {
      const v = valeurs[cle];
      if (typeof v === "string") valeurs[cle] = liste.format(v.split(",").map((code) => t(`plateformes.${code}`)));
    }
    if (typeof valeurs.moyens === "string") valeurs.moyens = liste.format(valeurs.moyens.split(",").map((code) => t(`moyens.${code}`)));
    if (typeof valeurs.sources === "string") valeurs.sources = liste.format(valeurs.sources.split(",").map((code) => t(`sources.${code}`)));
    if (typeof valeurs.source === "string") valeurs.source = t(`sources.${valeurs.source}`);
    if (typeof valeurs.noms === "string") valeurs.noms = liste.format(valeurs.noms.split("|").map((nom) => `« ${nom} »`));
    return t(`constats.${c.cle}`, valeurs);
  };
  const badge = (a: Appreciation) => (
    <span className={`inline-block rounded-md border-2 px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${STYLE[a]}`}>
      {t(`appreciations.${a}`)}
    </span>
  );

  return (
    <section aria-labelledby="titre-resultat" className="space-y-10">
      <div>
        <h2 id="titre-resultat" ref={refTitre} tabIndex={-1} className="text-3xl font-semibold break-words outline-none">
          {p("resultat.titre", { site: new URL(resultat.adresse).host })}
        </h2>
        <p className="mt-2 text-sm">{p("resultat.date", { date })}</p>
        <p className="mt-4 max-w-[62ch] leading-relaxed">{p("resultat.faitsObserves")}</p>
        <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2" aria-label={p("resultat.decompte")}>
          {APPRECIATIONS.map((a) => (
            <li key={a} className="font-semibold">
              {p(`resultat.compte.${a}`, { n: resultat.constats.filter((c) => c.appreciation === a).length })}
            </li>
          ))}
        </ul>
      </div>

      <table className="hidden w-full border-collapse text-left sm:table">
        <caption className="mb-3 text-left font-semibold">{p("resultat.legende")}</caption>
        <thead>
          <tr className="border-b-2 border-bleu-fonce">
            <th scope="col" className="py-2 pr-4">{p("resultat.colonnes.aspect")}</th>
            <th scope="col" className="py-2 pr-4">{p("resultat.colonnes.constat")}</th>
            <th scope="col" className="py-2 pr-4">{p("resultat.colonnes.appreciation")}</th>
            <th scope="col" className="py-2">{p("resultat.colonnes.critere")}</th>
          </tr>
        </thead>
        <tbody>
          {resultat.constats.map((c, i) => (
            <tr key={i} className="border-b border-border align-top">
              <th scope="row" className="py-3 pr-4 font-semibold">{t(`aspects.${c.aspect}`)}</th>
              <td className="max-w-[46ch] py-3 pr-4 leading-relaxed break-words">{texte(c)}</td>
              <td className="py-3 pr-4">{badge(c.appreciation)}</td>
              <td className="py-3 text-sm">{t(`criteres.${c.critere}`)}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <ul className="space-y-4 sm:hidden" aria-label={p("resultat.legende")}>
        {resultat.constats.map((c, i) => (
          <li key={i} className="rounded-lg border border-border bg-white p-4">
            <p className="flex flex-wrap items-center justify-between gap-2 font-semibold">
              {t(`aspects.${c.aspect}`)} {badge(c.appreciation)}
            </p>
            <p className="mt-2 leading-relaxed break-words">{texte(c)}</p>
            <p className="mt-2 text-sm">
              {p("resultat.colonnes.critere")} : {t(`criteres.${c.critere}`)}
            </p>
          </li>
        ))}
      </ul>

      <PlanCible
        projection={resultat.projection}
        dependDuJavascript={resultat.constats.some((c) => c.cle === "contenu_javascript")}
      />

      <section aria-labelledby="titre-hors-champ">
        <h2 id="titre-hors-champ" className="text-2xl font-semibold">{p("horsChamp.titre")}</h2>
        <ul className="mt-4 max-w-[62ch] list-disc space-y-2 pl-5 leading-relaxed">
          {HORS_CHAMP.map((cle) => (
            <li key={cle}>{p(`horsChamp.liste.${cle}`)}</li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="titre-aller-plus-loin" className="rounded-lg bg-bleu-fonce px-6 py-10 text-white sm:px-10">
        <h2 id="titre-aller-plus-loin" className="text-2xl font-semibold text-white">{p("appel.titre")}</h2>
        <p className="mt-3 max-w-[58ch] leading-relaxed">{p("appel.texte")}</p>
        <Button asChild size="lg" className="mt-6 h-auto min-h-11 bg-white px-5 py-2 text-base whitespace-normal text-bleu-fonce hover:bg-creme">
          <Link href={`/contact?pole=audit&site=${encodeURIComponent(resultat.adresse)}`}>{p("appel.bouton")}</Link>
        </Button>
      </section>
    </section>
  );
}
