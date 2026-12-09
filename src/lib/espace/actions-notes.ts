"use server";

import { refresh } from "next/cache";
import { codeDeRefus } from "@/lib/espace/erreurs";
import type { EtatAction } from "@/lib/espace/etat";
import { estUuid } from "@/lib/espace/format";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { CIBLES_NOTE, schemaNote, validerFormulaire, versObjet, type CibleNote } from "@/lib/validation/espace";

/** Ajoute une note à une demande, une institution ou une mission. La RLS vérifie que la cible est visible. */
export async function ajouterNote(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const entree = versObjet(formData);
  const type = entree.cible as CibleNote;
  if (!CIBLES_NOTE.includes(type) || !estUuid(entree.cibleId ?? "")) return { statut: "erreur", message: "serveur" };
  const r = validerFormulaire(schemaNote, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs: { contenu: entree.contenu ?? "" } };

  const supabase = await clientServeur();
  const { error } = await supabase.from("notes_internes").insert({ [`${type}_id`]: entree.cibleId, contenu: r.donnees.contenu });
  if (error) return { statut: "erreur", message: codeDeRefus(error.message), valeurs: { contenu: r.donnees.contenu } };
  refresh();
  return { statut: "succes", message: "ajoutee" };
}

/** Modifie une note de son auteur (la RLS refuse les notes des autres : 0 ligne). */
export async function modifierNote(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const entree = versObjet(formData);
  if (!estUuid(entree.id ?? "")) return { statut: "erreur", message: "serveur" };
  const r = validerFormulaire(schemaNote, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs: { contenu: entree.contenu ?? "" } };

  const supabase = await clientServeur();
  const { data, error } = await supabase.from("notes_internes").update({ contenu: r.donnees.contenu }).eq("id", entree.id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message), valeurs: { contenu: r.donnees.contenu } };
  refresh();
  return { statut: "succes", message: "enregistree" };
}
