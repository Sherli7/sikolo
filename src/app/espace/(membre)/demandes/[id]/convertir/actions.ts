"use server";

import { redirect } from "next/navigation";
import { codeDeRefus } from "@/lib/espace/erreurs";
import type { EtatAction } from "@/lib/espace/etat";
import { estUuid } from "@/lib/espace/format";
import { exigerAdmin } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { schemaConversion, validerFormulaire, versObjet } from "@/lib/validation/espace";

const CHAMPS = ["institution_mode", "institution_id", "nouvelle_nom", "nouvelle_type", "nouvelle_ville", "ajouter_contact", "titre", "formule", "consultant_id"];

/** Convertit une demande en mission, en une seule transaction (fonction convertir_demande). */
export async function convertir(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const entree = versObjet(formData);
  const valeurs = Object.fromEntries(CHAMPS.map((c) => [c, entree[c] ?? ""]));
  const demande = entree.demande ?? "";
  if (!estUuid(demande)) return { statut: "erreur", message: "serveur", valeurs };
  const r = validerFormulaire(schemaConversion, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };
  const v = r.donnees;

  const supabase = await clientServeur();
  let contact = null;
  if (v.ajouter_contact) {
    const { data: d } = await supabase.from("demandes").select("nom, fonction, email, telephone").eq("id", demande).maybeSingle();
    if (d) contact = { nom: d.nom, fonction: d.fonction, email: d.email, telephone: d.telephone };
  }
  const { data: mission, error } = await supabase.rpc("convertir_demande", {
    p_demande: demande,
    p_institution: v.institution_mode === "existante" ? v.institution_id : null,
    p_nouvelle_institution: v.institution_mode === "nouvelle" ? { nom: v.nouvelle_nom, type: v.nouvelle_type, ville: v.nouvelle_ville } : null,
    p_contact: contact,
    p_titre: v.titre,
    p_formule: v.formule || null,
    p_consultant: v.consultant_id || null,
  });

  if (error) {
    const code = codeDeRefus(error.message);
    // Déjà convertie (double envoi, ou un autre administrateur) : on rejoint la mission existante, avec un message.
    if (code === "deja_convertie") {
      const { data: d } = await supabase.from("demandes").select("mission_id").eq("id", demande).maybeSingle();
      if (d?.mission_id) redirect(`/espace/missions/${d.mission_id}?deja_convertie=1`);
    }
    return { statut: "erreur", message: code, valeurs };
  }
  redirect(`/espace/missions/${mission as string}`);
}
