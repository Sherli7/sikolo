"use server";

import type { EtatAction } from "@/lib/espace/etat";
import { urlDuSite } from "@/lib/site";
import { clientServeur } from "@/lib/supabase/serveur";
import { schemaEmail, validerFormulaire, versObjet } from "@/lib/validation/espace";

export async function demanderReinitialisation(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  const entree = versObjet(formData);
  const r = validerFormulaire(schemaEmail, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs: { email: entree.email ?? "" } };

  const supabase = await clientServeur();
  const { error } = await supabase.auth.resetPasswordForEmail(r.donnees.email, {
    redirectTo: `${urlDuSite()}/espace/auth/confirmer`,
  });
  if (error) console.error("Réinitialisation du mot de passe :", error.code ?? error.status);
  // Toujours la même réponse : on ne révèle pas si un compte existe.
  return { statut: "succes" };
}
