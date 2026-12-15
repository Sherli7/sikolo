"use server";

import { refresh } from "next/cache";
import { codeDeRefus } from "@/lib/espace/erreurs";
import type { EtatAction } from "@/lib/espace/etat";
import { estUuid } from "@/lib/espace/format";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { validerFormulaire, versObjet } from "@/lib/validation/espace";
import { schemaAction, schemaModificationAction } from "./plan-action";

/** Crée une action sur une recommandation (pas d'id) ou modifie une action existante (id). */
export async function enregistrerAction(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const entree = versObjet(formData);
  const valeurs = {
    recommandation_id: entree.recommandation_id ?? "",
    intitule: entree.intitule ?? "",
    responsable: entree.responsable ?? "",
    echeance: entree.echeance ?? "",
    indicateur: entree.indicateur ?? "",
    statut: entree.statut ?? "",
  };
  const creation = !entree.id;
  if (!creation && !estUuid(entree.id)) return { statut: "erreur", message: "serveur", valeurs };
  const r = validerFormulaire(creation ? schemaAction : schemaModificationAction, { ...entree, statut: entree.statut || undefined });
  const recoInvalide = creation && !estUuid(entree.recommandation_id ?? "");
  if (!r.succes || recoInvalide) {
    return { statut: "erreur", erreurs: { ...(recoInvalide ? { recommandation_id: "recommandation_id" } : {}), ...(r.succes ? {} : r.erreurs) }, valeurs };
  }

  const supabase = await clientServeur();
  const { data, error } = creation
    ? await supabase.from("actions").insert({ recommandation_id: entree.recommandation_id, ...r.donnees }).select("id")
    : await supabase.from("actions").update(r.donnees).eq("id", entree.id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message), valeurs };
  refresh();
  return { statut: "succes", message: creation ? "ajoutee" : "enregistree" };
}

export async function supprimerAction(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const { id } = versObjet(formData);
  if (!estUuid(id ?? "")) return { statut: "erreur", message: "serveur" };
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("actions").delete().eq("id", id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message) };
  refresh();
  return { statut: "succes", message: "supprimee" };
}
