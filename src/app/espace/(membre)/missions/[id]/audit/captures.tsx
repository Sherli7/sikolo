"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { useTranslations } from "next-intl";
import { ResumeErreurs } from "@/components/espace/formulaire";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ajouterCapture, supprimerCapture } from "@/lib/audit/actions";
import {
  aujourdhuiADouala,
  CAPTURES_MAX,
  TAILLE_MAX_CAPTURE,
} from "@/lib/audit/constantes";
import { reduireImage } from "@/lib/audit/reduire-image";
import { ETAT_REPOS } from "@/lib/espace/etat";
import { formaterDate } from "@/lib/espace/format";
import { Retour, SuppressionConfirmee } from "@/components/espace/audit-commun";
import { useAnnonce } from "@/components/espace/annonce";

export type CaptureAffichee = {
  id: string;
  url: string | null;
  legende: string;
  capture_le: string;
};

/** Miniatures des captures d'une observation et, si la mission est ouverte, l'ajout et le retrait. */
export function Captures({
  observationId,
  observeLe,
  pieces,
  ouvert,
}: {
  observationId: string;
  observeLe: string;
  pieces: CaptureAffichee[];
  ouvert: boolean;
}) {
  const t = useTranslations("espace.audit.captures");
  const erreurs = useTranslations("espace.erreurs.capture");
  const refus = useTranslations("espace.refus");
  // Refus décidé dans le navigateur : un fichier trop lourd n'est jamais envoyé (au-delà de 4,5 Mo, la requête échouerait).
  const [refusLocal, setRefusLocal] = useState("");
  const messages = useTranslations("espace.audit.messages");
  const [etat, envoyer, enCours] = useActionState(ajouterCapture, ETAT_REPOS);
  const formulaire = useRef<HTMLFormElement>(null);
  const prefixe = `capture-${observationId}-`;
  const annoncer = useAnnonce();
  const joindre = useRef<HTMLButtonElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  // Après un retrait : le bouton « Joindre », ou le titre des captures si le maximum était atteint.
  const apresRetrait = () =>
    annoncer(
      messages("capture_supprimee"),
      () => joindre.current ?? zone.current?.querySelector("h5") ?? null,
    );

  useEffect(() => {
    if (etat.statut === "succes") formulaire.current?.reset();
  }, [etat]);

  async function soumettre(evenement: FormEvent<HTMLFormElement>) {
    evenement.preventDefault();
    const donnees = new FormData(evenement.currentTarget);
    const fichier = donnees.get("fichier");
    setRefusLocal("");
    if (fichier instanceof File && fichier.size > 0) {
      const reduit = await reduireImage(fichier);
      if (reduit.size > TAILLE_MAX_CAPTURE) {
        setRefusLocal(refus("taille"));
        return;
      }
      donnees.set("fichier", reduit);
    }
    startTransition(() => envoyer(donnees));
  }

  const v = etat.valeurs ?? { legende: "", capture_le: observeLe };
  const erreurFichier = etat.erreurs?.fichier;

  return (
    <div ref={zone} className="mt-4 border-t border-border pt-3">
      <h5 className="font-medium">{t("titre")}</h5>
      {pieces.length > 0 && (
        <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(10rem,1fr))] gap-3">
          {pieces.map((p) => {
            const texte =
              p.legende ||
              t("sansLegende", { date: formaterDate(p.capture_le) });
            return (
              <li key={p.id} className="flex flex-col gap-2">
                <figure>
                  {p.url ? (
                    <a
                      href={p.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block rounded border border-border bg-white"
                    >
                      {/* URL signée de courte durée : pas d'optimisation d'image Next. */}
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.url}
                        alt={texte}
                        className="h-28 w-full object-contain"
                        loading="lazy"
                      />
                      <span className="sr-only">{t("agrandir")}</span>
                    </a>
                  ) : (
                    <p className="text-sm">{texte}</p>
                  )}
                  <figcaption className="mt-1 text-sm">
                    {p.legende && (
                      <span className="block break-words">{p.legende}</span>
                    )}
                    <span className="text-muted-foreground">
                      {formaterDate(p.capture_le)}
                    </span>
                  </figcaption>
                </figure>
                {ouvert && (
                  <SuppressionConfirmee
                    action={supprimerCapture}
                    id={p.id}
                    libelle={t("retirer")}
                    confirmer={t("confirmerRetrait")}
                    apresSuppression={apresRetrait}
                  />
                )}
              </li>
            );
          })}
        </ul>
      )}

      {ouvert &&
        (pieces.length >= CAPTURES_MAX ? (
          <p className="mt-2 text-sm">{t("maximum")}</p>
        ) : (
          <form
            ref={formulaire}
            onSubmit={soumettre}
            noValidate
            className="mt-3 flex flex-col gap-3"
          >
            <input type="hidden" name="observation_id" value={observationId} />
            <ResumeErreurs
              etat={etat}
              formulaire="capture"
              ordre={["fichier", "legende", "capture_le"]}
              prefixe={prefixe}
            />
            <div>
              <Label htmlFor={`${prefixe}champ-fichier`} className="text-base">
                {t("fichier")}
              </Label>
              <p
                id={`${prefixe}aide-fichier`}
                className="mt-1 text-sm text-muted-foreground"
              >
                {t("fichierAide")}
              </p>
              <input
                id={`${prefixe}champ-fichier`}
                name="fichier"
                type="file"
                accept="image/png,image/jpeg"
                aria-invalid={erreurFichier ? true : undefined}
                aria-describedby={`${prefixe}aide-fichier${erreurFichier ? ` ${prefixe}erreur-fichier` : ""}`}
                className="mt-2 block w-full max-w-full text-sm file:mr-3 file:rounded-md file:border file:border-border file:bg-white file:px-3 file:py-2"
              />
              {erreurFichier && (
                <p
                  id={`${prefixe}erreur-fichier`}
                  className="mt-1 text-sm text-destructive"
                >
                  {erreurs("fichier")}
                </p>
              )}
            </div>
            <div className="grid gap-3 sm:grid-cols-[1fr_12rem]">
              <div>
                <Label
                  htmlFor={`${prefixe}champ-legende`}
                  className="text-base"
                >
                  {t("legende")}
                </Label>
                <Input
                  id={`${prefixe}champ-legende`}
                  name="legende"
                  maxLength={300}
                  defaultValue={v.legende}
                  aria-invalid={etat.erreurs?.legende ? true : undefined}
                  aria-describedby={
                    etat.erreurs?.legende
                      ? `${prefixe}erreur-legende`
                      : undefined
                  }
                  className="mt-2 h-11 bg-white text-base md:text-base"
                />
                {etat.erreurs?.legende && (
                  <p
                    id={`${prefixe}erreur-legende`}
                    className="mt-1 text-sm text-destructive"
                  >
                    {erreurs("legende")}
                  </p>
                )}
              </div>
              <div>
                <Label
                  htmlFor={`${prefixe}champ-capture_le`}
                  className="text-base"
                >
                  {t("capture_le")}
                </Label>
                <Input
                  id={`${prefixe}champ-capture_le`}
                  name="capture_le"
                  type="date"
                  max={aujourdhuiADouala(new Date())}
                  defaultValue={v.capture_le}
                  aria-invalid={etat.erreurs?.capture_le ? true : undefined}
                  aria-describedby={
                    etat.erreurs?.capture_le
                      ? `${prefixe}erreur-capture_le`
                      : undefined
                  }
                  className="mt-2 h-11 bg-white text-base md:text-base"
                />
                {etat.erreurs?.capture_le && (
                  <p
                    id={`${prefixe}erreur-capture_le`}
                    className="mt-1 text-sm text-destructive"
                  >
                    {erreurs("capture_le")}
                  </p>
                )}
              </div>
            </div>
            <div>
              <Button
                ref={joindre}
                type="submit"
                variant="outline"
                disabled={enCours}
              >
                {enCours ? t("envoi") : t("joindre")}
              </Button>
            </div>
            {refusLocal ? (
              <p role="alert" className="text-sm text-destructive">
                {refusLocal}
              </p>
            ) : (
              <Retour etat={etat} succes={messages("capture_ajoutee")} />
            )}
          </form>
        ))}
    </div>
  );
}
