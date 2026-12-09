"use server";

import { refresh } from "next/cache";
import type { EtatAction } from "@/lib/espace/etat";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { schemaNom, schemaNouveauMotDePasse, validerFormulaire, versObjet } from "@/lib/validation/espace";

export async function renommer(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  const membre = await exigerMembre();
  const entree = versObjet(formData);
  const r = validerFormulaire(schemaNom, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs: { nom: entree.nom ?? "" } };

  const supabase = await clientServeur();
  const { data, error } = await supabase.from("profils").update({ nom: r.donnees.nom }).eq("id", membre.id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: "erreurServeur", valeurs: { nom: r.donnees.nom } };
  refresh();
  return { statut: "succes", valeurs: { nom: r.donnees.nom } };
}

export async function changerMotDePasse(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const r = validerFormulaire(schemaNouveauMotDePasse, versObjet(formData));
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs };
  const supabase = await clientServeur();
  const { error } = await supabase.auth.updateUser({ password: r.donnees.motDePasse });
  if (error) {
    console.error("Changement de mot de passe :", error.code ?? error.status);
    return { statut: "erreur", message: "erreurServeur" };
  }
  return { statut: "succes" };
}
