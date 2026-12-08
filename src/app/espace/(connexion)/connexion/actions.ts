"use server";

import { redirect } from "next/navigation";
import type { EtatAction } from "@/lib/espace/etat";
import { clientServeur } from "@/lib/supabase/serveur";
import { schemaConnexion, validerFormulaire, versObjet } from "@/lib/validation/espace";

export async function seConnecter(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  const entree = versObjet(formData);
  const valeurs = { email: entree.email ?? "" };
  const r = validerFormulaire(schemaConnexion, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };

  const supabase = await clientServeur();
  const { error } = await supabase.auth.signInWithPassword({ email: r.donnees.email, password: r.donnees.motDePasse });
  if (error) {
    // Même message que l'adresse existe ou non.
    const message = error.status && error.status >= 500 ? "erreurServeur" : "erreurIdentifiants";
    return { statut: "erreur", message, valeurs };
  }
  redirect("/espace");
}

export async function seDeconnecter(): Promise<void> {
  const supabase = await clientServeur();
  await supabase.auth.signOut();
  redirect("/espace/connexion");
}
