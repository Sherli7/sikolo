"use client";

import { useTranslations } from "next-intl";
import { texteLisible } from "@/lib/diagnostic/charte";
import type { ResultatDiagnostic } from "@/lib/diagnostic/diagnostiquer";
import type { ElementCible, Marquage, Zone } from "@/lib/diagnostic/projection";

type Ok = ResultatDiagnostic & { statut: "ok" };

const MARQUAGES: Marquage[] = ["present", "a_ameliorer", "non_releve"];
const BLEU_SIKOLO = "#1f3a5f";
const TEXTE = "#1a1a1a";
// Le résultat vient du serveur, mais rien n'entre dans un style sans être revérifié ici.
const COULEUR = /^#[0-9a-f]{6}$/;
const POLICE = /^data:font\/(woff2|woff|ttf|otf);base64,[A-Za-z0-9+/=]+$/;
const LOGO = /^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;

const couleur = (c: string | null | undefined) => (c && COULEUR.test(c) ? c : null);

/** Couleurs de la page dessinée : fond d'en-tête lisible en noir ou en blanc, sinon le bleu SIKOLO. */
function palette(charte: Ok["charte"]) {
  const principale = couleur(charte.principale);
  const fond = principale && texteLisible(principale) ? principale : BLEU_SIKOLO;
  const secondaires = charte.secondaires.map(couleur).filter((c): c is string => c !== null);
  return { fond, texte: texteLisible(fond) ?? "#ffffff", accent: secondaires[0] ?? fond, couleurs: [principale, ...secondaires].filter((c): c is string => c !== null) };
}

export function Apercu({ resultat }: { resultat: Ok }) {
  const t = useTranslations("diagnostic.projection");
  const { projection, contenu, charte } = resultat;
  const { fond, texte, accent, couleurs } = palette(charte);
  const police = charte.police.dataUrl && POLICE.test(charte.police.dataUrl) ? charte.police.dataUrl : null;
  const logo = charte.logo && LOGO.test(charte.logo) ? charte.logo : null;
  const familles = police ? `sikolo-apercu, ${charte.police.generique}` : charte.police.generique;
  const dependDuJavascript = resultat.constats.some((c) => c.cle === "contenu_javascript");
  const de = (zone: Zone) => projection.filter((e) => e.zone === zone);

  const badge = (m: Marquage) =>
    m === "present" ? (
      <span className="rounded-md border-2 px-2 py-0.5 text-sm font-semibold whitespace-nowrap" style={{ backgroundColor: fond, color: texte, borderColor: fond }}>
        {t(`marquages.${m}`)}
      </span>
    ) : (
      <span className={`rounded-md border-2 bg-white px-2 py-0.5 text-sm font-semibold whitespace-nowrap ${m === "non_releve" ? "border-dashed" : ""}`} style={{ color: TEXTE, borderColor: m === "non_releve" ? "#1a1a1a80" : accent }}>
        {t(`marquages.${m}`)}
      </span>
    );

  /** Textes du site repris sous un élément, seulement s'il a été relevé. */
  const repris = (e: ElementCible): string[] => {
    if (e.marquage === "non_releve") return [];
    if (e.extrait) return [e.extrait];
    if (e.cle === "actualites") return contenu.actualites.map((a) => (a.date ? `${a.titre} (${a.date})` : a.titre));
    if (e.cle === "contact_acces") return [contenu.email, contenu.telephone].filter((v): v is string => v !== null);
    return [];
  };

  const zone = (z: Zone, place = "") => (
    <div className={`rounded-lg border bg-white p-4 ${place}`} style={{ borderColor: "#1a1a1a33", borderTopColor: accent, borderTopWidth: 4 }}>
      {/* Les titres de la page dessinée suivent la police du site, pas celle de SIKOLO. */}
      <h3 className="text-lg font-semibold" style={{ fontFamily: "inherit", color: TEXTE }}>{t(`zones.${z}`)}</h3>
      <ul className={`mt-3 grid gap-2 ${z === "chemins" || z === "ouverture" ? "sm:grid-cols-2 lg:grid-cols-3" : ""}`}>
        {de(z).map((e) => (
          <li key={e.cle} className={`flex flex-wrap items-start justify-between gap-2 rounded-md border-2 px-3 py-2 ${e.marquage === "non_releve" ? "border-dashed" : ""}`} style={{ borderColor: e.marquage === "non_releve" ? "#1a1a1a66" : "#1a1a1a1f" }}>
            <span className="min-w-0 break-words">
              <span className="font-semibold">{t(`elements.${e.cle}`)}</span>
              {repris(e).map((r) => (
                <span key={r} className="block text-sm">{r}</span>
              ))}
              {e.valeurs?.date !== undefined && <span className="block text-sm">{t(`precisions.${e.cle}`, e.valeurs)}</span>}
              {e.marquage === "non_releve" && <span className="block text-sm italic">{t("aAjouter")}</span>}
            </span>
            {badge(e.marquage)}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <section aria-labelledby="titre-apercu">
      <h2 id="titre-apercu" className="text-2xl font-semibold">{t("titre")}</h2>
      <p className="mt-3 max-w-[62ch] leading-relaxed">{t("intro")}</p>
      <p className="mt-3 max-w-[62ch] text-sm leading-relaxed">{t("regle")}</p>
      {dependDuJavascript && <p className="mt-3 max-w-[62ch] font-semibold leading-relaxed">{t("javascript")}</p>}

      <div className="mt-6 max-w-3xl rounded-lg border border-border bg-white p-4">
        <h3 className="font-semibold">{t("charte.titre")}</h3>
        <dl className="mt-3 grid gap-3 sm:grid-cols-[auto_1fr] sm:gap-x-6">
          <dt className="font-semibold">{t("charte.couleurs")}</dt>
          <dd>
            {couleurs.length === 0 ? (
              t("charte.nonRelevees")
            ) : (
              <ul className="flex flex-wrap gap-3">
                {couleurs.map((c) => (
                  <li key={c} className="flex items-center gap-2">
                    <span aria-hidden="true" className="inline-block size-6 rounded border border-border" style={{ backgroundColor: c }} />
                    <span className="font-mono text-sm">{c}</span>
                  </li>
                ))}
              </ul>
            )}
          </dd>
          <dt className="font-semibold">{t("charte.police")}</dt>
          <dd className="break-words">
            {!charte.police.nom ? t("charte.nonRelevee") : police ? charte.police.nom : t("charte.policeProche", { police: charte.police.nom })}
          </dd>
          <dt className="font-semibold">{t("charte.logo")}</dt>
          <dd>
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- image en data: déjà vérifiée, que next/image n'optimise pas
              <img src={logo} alt="" className="h-12 w-auto max-w-48 object-contain" />
            ) : (
              t("charte.nonReleve")
            )}
          </dd>
        </dl>
      </div>

      <ul className="mt-5 flex flex-wrap gap-x-6 gap-y-2" aria-label={t("decompte")}>
        {MARQUAGES.map((m) => (
          <li key={m} className="font-semibold">{t(`compte.${m}`, { n: projection.filter((e) => e.marquage === m).length })}</li>
        ))}
      </ul>

      {police && <style>{`@font-face{font-family:sikolo-apercu;src:url(${police})}`}</style>}
      <div className="mt-6 overflow-hidden rounded-xl border-2 bg-[#f6f6f6]" style={{ fontFamily: familles, color: TEXTE, borderColor: fond }}>
        <div className="p-5 sm:p-6" style={{ backgroundColor: fond, color: texte }}>
          <h3 className="text-sm font-semibold" style={{ fontFamily: "inherit", color: texte }}>{t("zones.ou_suis_je")}</h3>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element -- image en data: déjà vérifiée, que next/image n'optimise pas
              <img src={logo} alt="" className="h-14 w-auto max-w-40 rounded bg-white object-contain p-1" />
            ) : (
              <span className="rounded border-2 border-dashed px-3 py-2 text-sm" style={{ borderColor: texte }}>
                {t("elements.logo")} : {t("aAjouter")}
              </span>
            )}
            <p className="min-w-0 text-2xl font-semibold break-words">{contenu.nom ?? `${t("elements.nom")} : ${t("aAjouter")}`}</p>
          </div>
          {contenu.menu.length > 0 && (
            <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold" aria-label={t("elements.menu")}>
              {contenu.menu.map((m) => (
                <li key={m} className="break-words">{m}</li>
              ))}
            </ul>
          )}
          <p className="mt-4 max-w-[62ch] leading-relaxed break-words">{contenu.description ?? `${t("elements.presentation")} : ${t("aAjouter")}`}</p>
          <ul className="mt-4 flex flex-wrap gap-2">
            {de("ou_suis_je").map((e) => (
              <li key={e.cle} className={`rounded-md border-2 px-2 py-0.5 text-sm ${e.marquage === "non_releve" ? "border-dashed" : ""}`} style={{ borderColor: texte }}>
                {t(`elements.${e.cle}`)} : {t(`marquages.${e.marquage}`)}
              </li>
            ))}
          </ul>
        </div>
        <div className="grid gap-3 p-3 sm:p-4 md:grid-cols-2">
          {zone("offre")}
          {zone("nouveautes")}
          {zone("chemins", "md:col-span-2")}
          {zone("ouverture", "md:col-span-2")}
        </div>
      </div>
    </section>
  );
}
