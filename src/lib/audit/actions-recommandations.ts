"use server";

import { refresh } from "next/cache";
import { codeDeRefus } from "@/lib/espace/erreurs";
import type { EtatAction } from "@/lib/espace/etat";
import { estUuid } from "@/lib/espace/format";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { validerFormulaire, versObjet } from "@/lib/validation/espace";
import { schemaRecommandation } from "./recommandations";

/** Crée ou modifie une recommandation et remplace ses liens aux observations, en une seule transaction (fonction SQL). */
export async function enregistrerRecommandation(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const entree = versObjet(formData);
  const observations = formData.getAll("observations").filter((v): v is string => typeof v === "string");
  const valeurs = {
    intitule: entree.intitule ?? "",
    description: entree.description ?? "",
    effet_attendu: entree.effet_attendu ?? "",
    effort: entree.effort ?? "",
    depend_direction: entree.depend_direction ?? "",
    observations: observations.join(","),
  };
  const creation = !entree.id;
  if (creation ? !estUuid(entree.mission_id ?? "") : !estUuid(entree.id)) return { statut: "erreur", message: "serveur", valeurs };
  const r = validerFormulaire(schemaRecommandation, { ...entree, observations });
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };

  const supabase = await clientServeur();
  const { error } = await supabase.rpc("enregistrer_recommandation", {
    p_id: creation ? null : entree.id,
    p_mission: creation ? entree.mission_id : null,
    p_intitule: r.donnees.intitule,
    p_description: r.donnees.description,
    p_effet: r.donnees.effet_attendu,
    p_effort: r.donnees.effort,
    p_depend: r.donnees.depend_direction,
    p_observations: r.donnees.observations,
  });
  if (error) return { statut: "erreur", message: codeDeRefus(error.message), valeurs };
  refresh();
  return { statut: "succes", message: creation ? "ajoutee" : "enregistree" };
}

/** Supprime une recommandation ; ses liens suivent en cascade. */
export async function supprimerRecommandation(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const { id } = versObjet(formData);
  if (!estUuid(id ?? "")) return { statut: "erreur", message: "serveur" };
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("recommandations").delete().eq("id", id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message) };
  refresh();
  return { statut: "succes", message: "supprimee" };
}
