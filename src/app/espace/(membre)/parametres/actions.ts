"use server";

import { updateTag } from "next/cache";
import { codeDeRefus } from "@/lib/espace/erreurs";
import type { EtatAction } from "@/lib/espace/etat";
import { estUuid } from "@/lib/espace/format";
import { exigerAdmin } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { schemaCoordonnees, schemaPrestation, schemaReseau, schemaTarif, validerFormulaire, versObjet } from "@/lib/validation/espace";

// Étiquettes de cache des lectures publiques (src/lib/donnees-publiques-cache.ts).
const ETIQUETTES = { parametres: "parametres-publics", reseaux: "reseaux-sociaux", tarifs: "tarifs-publics" } as const;

function saisie(entree: Record<string, string>, champs: string[]): Record<string, string> {
  return Object.fromEntries(champs.map((c) => [c, entree[c] ?? ""]));
}

const versMontant = (v: number | "") => (v === "" ? null : v);

export async function enregistrerCoordonnees(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const entree = versObjet(formData);
  const valeurs = saisie(entree, ["email_contact", "telephone", "adresse"]);
  const r = validerFormulaire(schemaCoordonnees, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("parametres_site").update(r.donnees).eq("id", 1).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message), valeurs };
  updateTag(ETIQUETTES.parametres);
  return { statut: "succes", valeurs };
}

export async function enregistrerAffichage(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const afficher = versObjet(formData).afficher_tarifs === "on";
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("parametres_site").update({ afficher_tarifs: afficher }).eq("id", 1).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message) };
  updateTag(ETIQUETTES.tarifs);
  updateTag(ETIQUETTES.parametres);
  return { statut: "succes", message: afficher ? "affiches" : "masques" };
}

export async function enregistrerTarif(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const entree = versObjet(formData);
  const valeurs = saisie(entree, ["montant_min", "montant_max", "unite", "note", "prestation", "ordre"]);
  if (!estUuid(entree.id ?? "")) return { statut: "erreur", message: "serveur", valeurs };
  const r = validerFormulaire(schemaTarif, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };
  const modification: Record<string, string | number | null> = {
    montant_min: versMontant(r.donnees.montant_min),
    montant_max: versMontant(r.donnees.montant_max),
    unite: r.donnees.unite,
    note: r.donnees.note || null,
  };
  if (r.donnees.prestation) modification.prestation = r.donnees.prestation;
  if (r.donnees.ordre !== undefined) modification.ordre = r.donnees.ordre;
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("tarifs").update(modification).eq("id", entree.id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message), valeurs };
  updateTag(ETIQUETTES.tarifs);
  return { statut: "succes", valeurs };
}

export async function ajouterPrestation(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const entree = versObjet(formData);
  const valeurs = saisie(entree, ["prestation", "montant_min", "montant_max", "unite"]);
  const r = validerFormulaire(schemaPrestation, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };
  const supabase = await clientServeur();
  const { count } = await supabase.from("tarifs").select("id", { count: "exact", head: true }).is("formule", null);
  const { error } = await supabase.from("tarifs").insert({
    prestation: r.donnees.prestation,
    montant_min: versMontant(r.donnees.montant_min),
    montant_max: versMontant(r.donnees.montant_max),
    unite: r.donnees.unite,
    ordre: (count ?? 0) + 1,
  });
  if (error) return { statut: "erreur", message: codeDeRefus(error.message), valeurs };
  updateTag(ETIQUETTES.tarifs);
  return { statut: "succes" };
}

export async function retirerPrestation(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const { id } = versObjet(formData);
  if (!estUuid(id ?? "")) return { statut: "erreur", message: "serveur" };
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("tarifs").delete().eq("id", id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message) };
  updateTag(ETIQUETTES.tarifs);
  return { statut: "succes" };
}

export async function enregistrerReseau(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const entree = versObjet(formData);
  const valeurs = saisie(entree, ["plateforme", "url", "ordre", "actif"]);
  const r = validerFormulaire(schemaReseau, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };
  const supabase = await clientServeur();
  if (entree.id) {
    if (!estUuid(entree.id)) return { statut: "erreur", message: "serveur", valeurs };
    const { data, error } = await supabase.from("reseaux_sociaux").update(r.donnees).eq("id", entree.id).select("id");
    if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message), valeurs };
  } else {
    const { error } = await supabase.from("reseaux_sociaux").insert(r.donnees);
    if (error) return { statut: "erreur", message: codeDeRefus(error.message), valeurs };
  }
  updateTag(ETIQUETTES.reseaux);
  return entree.id ? { statut: "succes", valeurs } : { statut: "succes" };
}

export async function supprimerReseau(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerAdmin();
  const { id } = versObjet(formData);
  if (!estUuid(id ?? "")) return { statut: "erreur", message: "serveur" };
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("reseaux_sociaux").delete().eq("id", id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message) };
  updateTag(ETIQUETTES.reseaux);
  return { statut: "succes" };
}
