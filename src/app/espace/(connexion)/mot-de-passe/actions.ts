"use server";

import { redirect } from "next/navigation";
import type { EtatAction } from "@/lib/espace/etat";
import { clientServeur } from "@/lib/supabase/serveur";
import { schemaNouveauMotDePasse, validerFormulaire, versObjet } from "@/lib/validation/espace";

/** Après une invitation ou une réinitialisation (session ouverte par /espace/auth/confirmer). */
export async function definirMotDePasse(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  const r = validerFormulaire(schemaNouveauMotDePasse, versObjet(formData));
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs };

  const supabase = await clientServeur();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { statut: "erreur", message: "erreurSession" };

  const { error } = await supabase.auth.updateUser({ password: r.donnees.motDePasse });
  if (error) {
    console.error("Changement de mot de passe :", error.code ?? error.status);
    return { statut: "erreur", message: "erreurServeur" };
  }
  redirect("/espace");
}
