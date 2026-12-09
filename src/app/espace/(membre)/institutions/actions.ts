"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { codeDeRefus } from "@/lib/espace/erreurs";
import type { EtatAction } from "@/lib/espace/etat";
import { estUuid } from "@/lib/espace/format";
import { exigerAdmin } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { schemaContact, schemaInstitution, validerFormulaire, versObjet } from "@/lib/validation/espace";

const CHAMPS_INSTITUTION = ["nom", "sigle", "type", "ville", "pays", "site_web"] as const;
const CHAMPS_CONTACT = ["nom", "fonction", "email", "telephone", "est_decideur"] as const;

function valeursSaisies(entree: Record<string, string>, champs: readonly string[]): Record<string, string> {
  return Object.fromEntries(champs.map((c) => [c, entree[c] ?? ""]));
}

export async function creerInstitution(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const entree = versObjet(formData);
  const valeurs = valeursSaisies(entree, CHAMPS_INSTITUTION);
  const r = validerFormulaire(schemaInstitution, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("institutions").insert(r.donnees).select("id").single();
  if (error || !data) return { statut: "erreur", message: codeDeRefus(error?.message), valeurs };
  redirect(`/espace/institutions/${data.id}`);
}

export async function modifierInstitution(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const entree = versObjet(formData);
  const valeurs = valeursSaisies(entree, CHAMPS_INSTITUTION);
  if (!estUuid(entree.id ?? "")) return { statut: "erreur", message: "serveur", valeurs };
  const r = validerFormulaire(schemaInstitution, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("institutions").update(r.donnees).eq("id", entree.id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message), valeurs };
  refresh();
  return { statut: "succes", message: "enregistree", valeurs };
}

export async function ajouterContact(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const entree = versObjet(formData);
  const valeurs = valeursSaisies(entree, CHAMPS_CONTACT);
  if (!estUuid(entree.institution_id ?? "")) return { statut: "erreur", message: "serveur", valeurs };
  const r = validerFormulaire(schemaContact, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };
  const supabase = await clientServeur();
  const { error } = await supabase.from("contacts_institution").insert({ ...r.donnees, institution_id: entree.institution_id });
  if (error) return { statut: "erreur", message: codeDeRefus(error.message), valeurs };
  refresh();
  return { statut: "succes", message: "ajoute" };
}

export async function modifierContact(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const entree = versObjet(formData);
  const valeurs = valeursSaisies(entree, CHAMPS_CONTACT);
  if (!estUuid(entree.id ?? "")) return { statut: "erreur", message: "serveur", valeurs };
  const r = validerFormulaire(schemaContact, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("contacts_institution").update(r.donnees).eq("id", entree.id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message), valeurs };
  refresh();
  return { statut: "succes", message: "enregistre", valeurs };
}

export async function supprimerContact(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const { id } = versObjet(formData);
  if (!estUuid(id ?? "")) return { statut: "erreur", message: "serveur" };
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("contacts_institution").delete().eq("id", id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message) };
  refresh();
  return { statut: "succes" };
}
