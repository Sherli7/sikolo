"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { STATUTS_DEMANDE } from "@/lib/espace/demandes";
import { codeDeRefus } from "@/lib/espace/erreurs";
import type { EtatAction } from "@/lib/espace/etat";
import { estUuid } from "@/lib/espace/format";
import { exigerAdmin, exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { versObjet } from "@/lib/validation/espace";

/** Change le statut d'une demande. Les transitions permises sont vérifiées par la base. */
export async function changerStatut(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const { id, statut } = versObjet(formData);
  if (!estUuid(id ?? "") || !STATUTS_DEMANDE.some((s) => s === statut)) return { statut: "erreur", message: "serveur" };
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("demandes").update({ statut }).eq("id", id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message) };
  refresh();
  return { statut: "succes", message: "statut" };
}

/** Assigne une demande à un membre de l'équipe, ou retire l'assignation (administration seulement). */
export async function assigner(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const { id, assignee } = versObjet(formData);
  if (!estUuid(id ?? "") || (assignee && !estUuid(assignee))) return { statut: "erreur", message: "serveur" };
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("demandes").update({ assignee_a: assignee || null }).eq("id", id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message) };
  refresh();
  return { statut: "succes", message: "assignation" };
}

/** Supprime une demande sans suite (administration seulement ; la base refuse les autres statuts). */
export async function supprimer(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const { id } = versObjet(formData);
  if (!estUuid(id ?? "")) return { statut: "erreur", message: "serveur" };
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("demandes").delete().eq("id", id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message) };
  redirect("/espace/demandes?supprimee=1");
}
