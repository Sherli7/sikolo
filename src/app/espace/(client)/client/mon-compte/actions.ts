"use server";

import type { EtatAction } from "@/lib/espace/etat";
import { exigerClient } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { schemaNouveauMotDePasse, validerFormulaire, versObjet } from "@/lib/validation/espace";

export async function changerMotDePasseClient(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerClient();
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
