"use server";

import { clientPublic } from "@/lib/supabase/public";
import { traiterDemande, type EtatFormulaire, type Inserer } from "@/lib/demande/traiter";

const insererDemande: Inserer = async (d) => {
  const client = clientPublic();
  if (!client) return { ok: false };
  // Pas de `.select()` : le public n'a pas le droit de relire les demandes.
  const { error } = await client.from("demandes").insert({
    institution: d.institution,
    nom: d.nom,
    fonction: d.fonction,
    email: d.email,
    telephone: d.telephone,
    besoin: d.besoin,
    pole: d.pole,
    consentement: d.consentement,
  });
  // On journalise le code d'erreur seulement, jamais le contenu de la demande.
  if (error) console.error("Demande de diagnostic non enregistrée :", error.code ?? "inconnu");
  return { ok: !error };
};

export async function soumettreDemande(_etat: EtatFormulaire, formData: FormData): Promise<EtatFormulaire> {
  return traiterDemande(formData, { inserer: insererDemande });
}
