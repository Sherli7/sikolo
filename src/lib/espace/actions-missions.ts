"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { codeDeRefus } from "@/lib/espace/erreurs";
import type { EtatAction } from "@/lib/espace/etat";
import { estUuid } from "@/lib/espace/format";
import { estEtape } from "@/lib/espace/parcours";
import { exigerAdmin, exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { schemaCloture, schemaDates, schemaMission, validerFormulaire, versObjet } from "@/lib/validation/espace";

type Modification = Record<string, string | number | boolean | null>;

/** Applique une modification à une mission ; la base vérifie le périmètre et les garde-fous. */
async function modifier(id: string | undefined, modification: Modification, message: string): Promise<EtatAction> {
  if (!estUuid(id ?? "")) return { statut: "erreur", message: "serveur" };
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("missions").update(modification).eq("id", id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message) };
  refresh();
  return { statut: "succes", message };
}

/** Création d'une mission sans demande (administration) : elle démarre à l'étape 1. */
export async function creerMission(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const entree = versObjet(formData);
  const valeurs = { institution_id: entree.institution_id ?? "", titre: entree.titre ?? "", formule: entree.formule ?? "", consultant_id: entree.consultant_id ?? "" };
  const r = validerFormulaire(schemaMission, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };
  const supabase = await clientServeur();
  const { data, error } = await supabase
    .from("missions")
    .insert({ institution_id: r.donnees.institution_id, titre: r.donnees.titre, formule: r.donnees.formule || null, consultant_id: r.donnees.consultant_id || null })
    .select("id")
    .single();
  if (error || !data) return { statut: "erreur", message: codeDeRefus(error?.message), valeurs };
  redirect(`/espace/missions/${data.id}`);
}

export async function changerEtape(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const { id, etape } = versObjet(formData);
  const n = Number(etape);
  if (!estEtape(n)) return { statut: "erreur", message: "serveur" };
  const r = await modifier(id, { etape: n }, "etape");
  return r.statut === "succes" ? { ...r, valeurs: { etape: String(n) } } : r;
}

export async function enregistrerDates(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const entree = versObjet(formData);
  const valeurs = { date_debut: entree.date_debut ?? "", date_fin: entree.date_fin ?? "" };
  const r = validerFormulaire(schemaDates, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };
  const resultat = await modifier(entree.id, { date_debut: r.donnees.date_debut || null, date_fin: r.donnees.date_fin || null }, "dates");
  return { ...resultat, valeurs };
}

export async function confierMission(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const { id, consultant_id } = versObjet(formData);
  if (consultant_id && !estUuid(consultant_id)) return { statut: "erreur", message: "serveur" };
  return modifier(id, { consultant_id: consultant_id || null }, "consultant");
}

export async function clore(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const entree = versObjet(formData);
  const valeurs = { etat: entree.etat ?? "", motif: entree.motif ?? "" };
  const r = validerFormulaire(schemaCloture, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };
  const resultat = await modifier(entree.id, { etat: r.donnees.etat, motif_cloture: r.donnees.etat === "abandonnee" ? r.donnees.motif : r.donnees.motif || null }, "close");
  return resultat.statut === "erreur" ? { ...resultat, valeurs } : resultat;
}

export async function rouvrir(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  return modifier(versObjet(formData).id, { etat: "en_cours" }, "rouverte");
}

/** Rend la mission visible (ou non) dans l'espace du client ; permis aussi sur une mission close. */
export async function changerVisibiliteClient(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const { mission_id, visible } = versObjet(formData);
  return modifier(mission_id, { visible_client: visible === "oui" }, "visibilite");
}

/** Accord de l'administration pour envoyer les constats de la mission au service d'IA (après accord du client). */
export async function changerAutorisationIa(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const { mission_id, autorisee } = versObjet(formData);
  return modifier(mission_id, { ia_autorisee: autorisee === "oui" }, "ia");
}
