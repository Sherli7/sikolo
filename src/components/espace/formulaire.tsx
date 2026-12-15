"use client";

import { useEffect, useRef, type ComponentProps } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { contenuDuResume, type EtatAction } from "@/lib/espace/etat";

/** Résumé des erreurs : annoncé (role="alert"), reçoit le focus, chaque erreur mène à son champ. */
export function ResumeErreurs({
  etat,
  formulaire,
  ordre,
  messageGlobal,
  prefixe = "",
}: {
  etat: EtatAction;
  formulaire: string;
  ordre: string[];
  messageGlobal?: string;
  /** Préfixe des identifiants, quand plusieurs formulaires partagent une page. */
  prefixe?: string;
}) {
  const t = useTranslations("espace");
  const ref = useRef<HTMLDivElement>(null);
  const champs = ordre.filter((c) => etat.erreurs?.[c]);

  useEffect(() => {
    if (etat.statut === "erreur") ref.current?.focus();
  }, [etat]);

  const contenu = contenuDuResume(etat, champs, messageGlobal);
  if (contenu === "rien") return null;
  return (
    <div
      ref={ref}
      tabIndex={-1}
      role="alert"
      className="rounded-lg border-2 border-destructive bg-white p-4 outline-none"
    >
      {contenu === "champs" ? (
        <>
          <p className="font-semibold">{t("formulaire.erreurTitre")}</p>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {champs.map((c) => (
              <li key={c}>
                <a
                  href={`#${prefixe}champ-${c}`}
                  className="text-destructive underline"
                >
                  {t(`erreurs.${formulaire}.${c}`)}
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="font-semibold">{messageGlobal}</p>
      )}
    </div>
  );
}

type PropsChamp = {
  nom: string;
  libelle: string;
  etat: EtatAction;
  formulaire: string;
  aide?: string;
  /** Préfixe des identifiants, quand plusieurs formulaires partagent une page. */
  prefixe?: string;
} & Omit<ComponentProps<typeof Input>, "id" | "name">;

/** Champ texte avec libellé, aide et erreur reliées (aria-describedby). */
export function ChampTexte({
  nom,
  libelle,
  etat,
  formulaire,
  aide,
  prefixe = "",
  defaultValue,
  ...props
}: PropsChamp) {
  const t = useTranslations("espace");
  const erreur = etat.erreurs?.[nom];
  const decrit =
    [
      aide ? `${prefixe}aide-${nom}` : null,
      erreur ? `${prefixe}erreur-${nom}` : null,
    ]
      .filter(Boolean)
      .join(" ") || undefined;
  return (
    <div>
      <Label htmlFor={`${prefixe}champ-${nom}`} className="text-base">
        {libelle}
      </Label>
      {aide && (
        <p
          id={`${prefixe}aide-${nom}`}
          className="mt-1 text-sm text-muted-foreground"
        >
          {aide}
        </p>
      )}
      <Input
        id={`${prefixe}champ-${nom}`}
        name={nom}
        defaultValue={defaultValue ?? etat.valeurs?.[nom] ?? ""}
        aria-invalid={erreur ? true : undefined}
        aria-describedby={decrit}
        className="mt-2 h-11 bg-white text-base md:text-base"
        {...props}
      />
      {erreur && (
        <p
          id={`${prefixe}erreur-${nom}`}
          className="mt-1 text-sm text-destructive"
        >
          {t(`erreurs.${formulaire}.${erreur}`)}
        </p>
      )}
    </div>
  );
}
