import { getTranslations } from "next-intl/server";
import { LOCALE } from "@/i18n/request";
import { formaterDateHeure } from "@/lib/espace/format";
import { nomsDesProfils } from "@/lib/espace/profils";
import type { Membre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import type { CibleNote } from "@/lib/validation/espace";
import {
  FormulaireModifierNote,
  FormulaireNouvelleNote,
} from "./formulaires-notes";

type Note = {
  id: string;
  auteur_id: string;
  contenu: string;
  created_at: string;
  updated_at: string;
};

/** Notes internes d'une demande, d'une institution ou d'une mission : liste, ajout, modification de ses propres notes. */
export async function Notes({
  cible,
  membre,
}: {
  cible: { type: CibleNote; id: string };
  membre: Membre;
}) {
  const t = await getTranslations({
    locale: LOCALE,
    namespace: "espace.notes",
  });
  const supabase = await clientServeur();
  const { data } = await supabase
    .from("notes_internes")
    .select("id, auteur_id, contenu, created_at, updated_at")
    .eq(`${cible.type}_id`, cible.id)
    .order("created_at");
  const notes = (data ?? []) as Note[];
  const auteurs = await nomsDesProfils(
    supabase,
    notes.map((n) => n.auteur_id),
  );

  return (
    <section aria-labelledby="titre-notes" className="mt-10">
      <h2 id="titre-notes" className="text-xl font-semibold">
        {t("titre")}
      </h2>
      {notes.length === 0 ? (
        <p className="mt-3">{t("aucune")}</p>
      ) : (
        <ul aria-label={t("liste")} className="mt-4 flex flex-col gap-4">
          {notes.map((n) => (
            <li
              key={n.id}
              className="rounded-lg border border-border bg-white p-4"
            >
              <p className="text-sm text-muted-foreground">
                {t("parAuteur", {
                  auteur: auteurs.get(n.auteur_id) ?? "—",
                  date: formaterDateHeure(n.created_at),
                })}
                {n.updated_at !== n.created_at && <> ({t("modifiee")})</>}
              </p>
              <p className="mt-2 whitespace-pre-wrap">{n.contenu}</p>
              {n.auteur_id === membre.id && (
                <FormulaireModifierNote id={n.id} contenu={n.contenu} />
              )}
            </li>
          ))}
        </ul>
      )}
      <FormulaireNouvelleNote cible={cible.type} cibleId={cible.id} />
    </section>
  );
}
