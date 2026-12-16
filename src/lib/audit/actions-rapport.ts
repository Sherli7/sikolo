"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { z } from "zod";
import { codeDeRefus } from "@/lib/espace/erreurs";
import type { EtatAction } from "@/lib/espace/etat";
import { estUuid } from "@/lib/espace/format";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { validerFormulaire, versObjet } from "@/lib/validation/espace";
import { aujourdhuiADouala } from "./constantes";
import { chargerRapport, construireRapport } from "./construire-rapport";
import { designerFigures, rapportComplet } from "./rapport";

const texte = z.string().max(6000).default("");
const schemaRedaction = z.object({ contexte: texte, synthese: texte, conclusion: texte });
const schemaEnvoi = z.object({
  envoye_le: z.iso.date().refine((d) => d <= aujourdhuiADouala(new Date())),
  destinataire: z.string().trim().min(2).max(300),
});

/** Enregistre les trois textes rédigés (une ligne par mission, créée au premier enregistrement). */
export async function enregistrerRedaction(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const entree = versObjet(formData);
  const valeurs = { contexte: entree.contexte ?? "", synthese: entree.synthese ?? "", conclusion: entree.conclusion ?? "" };
  if (!estUuid(entree.mission_id ?? "")) return { statut: "erreur", message: "serveur", valeurs };
  const r = validerFormulaire(schemaRedaction, valeurs);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };
  const supabase = await clientServeur();
  const { error } = await supabase.from("redactions_rapport").upsert({ mission_id: entree.mission_id, ...r.donnees });
  if (error) return { statut: "erreur", message: codeDeRefus(error.message), valeurs };
  refresh();
  return { statut: "succes", message: "textes" };
}

/** Règle `dans_rapport` : cochées ⇒ en annexe, les autres captures de la mission ⇒ hors annexe. */
export async function enregistrerAnnexes(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const { mission_id } = versObjet(formData);
  if (!estUuid(mission_id ?? "")) return { statut: "erreur", message: "serveur" };
  const cochees = new Set(formData.getAll("annexes").filter((v): v is string => typeof v === "string" && estUuid(v)));
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("pieces_jointes").select("id, observations!inner(mission_id)").eq("observations.mission_id", mission_id);
  if (error) return { statut: "erreur", message: codeDeRefus(error.message) };
  const ids = (data ?? []).map((p) => p.id as string);
  const oui = ids.filter((id) => cochees.has(id));
  const non = ids.filter((id) => !cochees.has(id));
  for (const [liste, valeur] of [[oui, true], [non, false]] as const) {
    if (!liste.length) continue;
    const maj = await supabase.from("pieces_jointes").update({ dans_rapport: valeur }).in("id", liste);
    if (maj.error) return { statut: "erreur", message: codeDeRefus(maj.error.message) };
  }
  refresh();
  return { statut: "succes", message: "annexes" };
}

/** Version finale : vérifiée, rendue, déposée, puis numérotée en base (le fichier est retiré si la base refuse). */
export async function genererVersionFinale(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const { mission_id } = versObjet(formData);
  if (!estUuid(mission_id ?? "")) return { statut: "erreur", message: "serveur" };
  const supabase = await clientServeur();
  const chargement = await chargerRapport(supabase, mission_id);
  if (!chargement) return { statut: "erreur", message: "serveur" };
  if (chargement.mission.etat !== "en_cours") return { statut: "erreur", message: "mission_close" };
  if (!rapportComplet(chargement.verification)) return { statut: "erreur", message: "rapport_incomplet" };

  const { data: derniere } = await supabase.from("rapports").select("version").eq("mission_id", mission_id).order("version", { ascending: false }).limit(1).maybeSingle();
  const version = ((derniere?.version as number | undefined) ?? 0) + 1;
  const { pdf, manquantes, illisibles, indisponible } = await construireRapport(supabase, chargement, { projet: false, version, genereLe: aujourdhuiADouala(new Date()) });
  if (indisponible) return { statut: "erreur", message: "stockage_indisponible" };
  for (const [message, figures] of [["capture_manquante", manquantes], ["image_illisible", illisibles]] as const) {
    if (figures.length) return { statut: "erreur", message, parametres: { nombre: figures.length, figures: designerFigures(figures) } };
  }

  const chemin = `missions/${mission_id}/${randomUUID()}.pdf`;
  const depot = await supabase.storage.from("rapports").upload(chemin, pdf, { contentType: "application/pdf", upsert: false });
  if (depot.error) return { statut: "erreur", message: codeDeRefus(depot.error.message) };
  const { error } = await supabase.from("rapports").insert({ mission_id, version, chemin_stockage: chemin, taille: pdf.length });
  if (error) {
    await supabase.storage.from("rapports").remove([chemin]);
    return { statut: "erreur", message: codeDeRefus(error.message) };
  }
  refresh();
  return { statut: "succes", message: "generee", valeurs: { version: String(version) } };
}

/** Note l'envoi d'une version (l'application n'envoie rien elle-même). */
export async function noterEnvoi(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const entree = versObjet(formData);
  const valeurs = { envoye_le: entree.envoye_le ?? "", destinataire: entree.destinataire ?? "" };
  if (!estUuid(entree.rapport_id ?? "")) return { statut: "erreur", message: "serveur", valeurs };
  const r = validerFormulaire(schemaEnvoi, valeurs);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };
  const supabase = await clientServeur();
  const { error } = await supabase.from("envois_rapport").insert({ rapport_id: entree.rapport_id, ...r.donnees });
  if (error) return { statut: "erreur", message: codeDeRefus(error.message), valeurs };
  refresh();
  return { statut: "succes", message: "envoi" };
}

export async function supprimerEnvoi(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const { id } = versObjet(formData);
  if (!estUuid(id ?? "")) return { statut: "erreur", message: "serveur" };
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("envois_rapport").delete().eq("id", id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message) };
  refresh();
  return { statut: "succes", message: "envoiRetire" };
}

/** Met une version finale à disposition du client ; une seconde demande (double clic) vaut succès. */
export async function mettreADisposition(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const { rapport_id } = versObjet(formData);
  if (!estUuid(rapport_id ?? "")) return { statut: "erreur", message: "serveur" };
  const supabase = await clientServeur();
  const { error } = await supabase.from("rapports_client").insert({ rapport_id });
  // Déjà disponible : refus du déclencheur, ou clé unique quand deux demandes arrivent en même temps.
  const deja = error && (error.code === "23505" || codeDeRefus(error.message) === "deja_disponible");
  if (error && !deja) return { statut: "erreur", message: codeDeRefus(error.message) };
  refresh();
  return { statut: "succes", message: "disponible" };
}

/** Retire une version de l'espace du client (le fichier et la version restent). */
export async function retirerMiseADisposition(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const { id } = versObjet(formData);
  if (!estUuid(id ?? "")) return { statut: "erreur", message: "serveur" };
  const supabase = await clientServeur();
  const { data, error } = await supabase.from("rapports_client").delete().eq("rapport_id", id).select("rapport_id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message) };
  refresh();
  return { statut: "succes", message: "retiree" };
}
