"use server";

import { randomUUID } from "node:crypto";
import { refresh } from "next/cache";
import { codeDeRefus } from "@/lib/espace/erreurs";
import type { EtatAction } from "@/lib/espace/etat";
import { estUuid } from "@/lib/espace/format";
import { exigerMembre } from "@/lib/espace/session";
import { clientServeur } from "@/lib/supabase/serveur";
import { validerFormulaire, versObjet } from "@/lib/validation/espace";
import { TAILLE_MAX_CAPTURE } from "./constantes";
import { typeImage } from "./image";
import { schemaCapture, schemaObservation } from "./validation";

const BUCKET = "audit";
const CHAMPS_OBSERVATION = ["niveau", "critere_id", "observe_le", "nature", "support", "constat"] as const;

/** Saisie à réafficher après une erreur. */
function valeursObservation(entree: Record<string, string>): Record<string, string> {
  return Object.fromEntries(CHAMPS_OBSERVATION.map((c) => [c, entree[c] ?? ""]));
}

/** Nouvelle observation sur une mission ; la base vérifie le périmètre, la date, le niveau du critère et la mission ouverte. */
export async function creerObservation(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const entree = versObjet(formData);
  if (!estUuid(entree.mission_id ?? "")) return { statut: "erreur", message: "serveur" };
  const valeurs = valeursObservation(entree);
  const r = validerFormulaire(schemaObservation, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };

  const supabase = await clientServeur();
  const { error } = await supabase.from("observations").insert({ mission_id: entree.mission_id, ...r.donnees });
  if (error) return { statut: "erreur", message: codeDeRefus(error.message), valeurs };
  refresh();
  return { statut: "succes", message: "ajoutee" };
}

export async function modifierObservation(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const entree = versObjet(formData);
  if (!estUuid(entree.id ?? "")) return { statut: "erreur", message: "serveur" };
  const valeurs = valeursObservation(entree);
  const r = validerFormulaire(schemaObservation, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };

  const supabase = await clientServeur();
  const { data, error } = await supabase.from("observations").update(r.donnees).eq("id", entree.id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message), valeurs };
  refresh();
  return { statut: "succes", message: "enregistree" };
}

/** Supprime l'observation (ses captures suivent en cascade), puis les fichiers de ses captures. */
export async function supprimerObservation(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const { id } = versObjet(formData);
  if (!estUuid(id ?? "")) return { statut: "erreur", message: "serveur" };

  const supabase = await clientServeur();
  const { data: pieces } = await supabase.from("pieces_jointes").select("chemin_stockage").eq("observation_id", id);
  const { data, error } = await supabase.from("observations").delete().eq("id", id).select("id");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message) };
  const chemins = (pieces ?? []).map((p) => p.chemin_stockage as string);
  // Un fichier resté en place après un échec ici n'est rattaché à rien et reste privé.
  if (chemins.length) await supabase.storage.from(BUCKET).remove(chemins);
  refresh();
  return { statut: "succes", message: "supprimee" };
}

/** Joint une capture (PNG ou JPEG, 4 Mo au plus) à une observation : dépôt du fichier, puis enregistrement. */
export async function ajouterCapture(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const entree = versObjet(formData);
  const valeurs = { legende: entree.legende ?? "", capture_le: entree.capture_le ?? "" };
  const fichier = formData.get("fichier");
  if (!estUuid(entree.observation_id ?? "")) return { statut: "erreur", message: "serveur" };
  if (!(fichier instanceof File) || fichier.size === 0) return { statut: "erreur", erreurs: { fichier: "fichier" }, valeurs };
  if (fichier.size > TAILLE_MAX_CAPTURE) return { statut: "erreur", message: "taille", valeurs };
  const r = validerFormulaire(schemaCapture, entree);
  if (!r.succes) return { statut: "erreur", erreurs: r.erreurs, valeurs };

  const octets = new Uint8Array(await fichier.arrayBuffer());
  const type = typeImage(octets);
  if (!type) return { statut: "erreur", message: "format", valeurs };

  const supabase = await clientServeur();
  const { data: obs } = await supabase.from("observations").select("mission_id").eq("id", entree.observation_id).maybeSingle();
  if (!obs) return { statut: "erreur", message: "serveur", valeurs };

  const chemin = `missions/${obs.mission_id}/observations/${entree.observation_id}/${randomUUID()}.${type}`;
  const typeMime = type === "png" ? "image/png" : "image/jpeg";
  const depot = await supabase.storage.from(BUCKET).upload(chemin, octets, { contentType: typeMime, upsert: false });
  if (depot.error) {
    // Le stockage refuse le dépôt sur une mission close : on le dit comme tel.
    const { data: ouverte } = await supabase.rpc("mission_ouverte", { m: obs.mission_id });
    return { statut: "erreur", message: ouverte === false ? "mission_close" : "serveur", valeurs };
  }

  const { error } = await supabase.from("pieces_jointes").insert({
    observation_id: entree.observation_id,
    chemin_stockage: chemin,
    legende: r.donnees.legende,
    capture_le: r.donnees.capture_le,
    type_mime: typeMime,
    taille: octets.byteLength,
  });
  if (error) {
    await supabase.storage.from(BUCKET).remove([chemin]);
    return { statut: "erreur", message: codeDeRefus(error.message), valeurs };
  }
  refresh();
  return { statut: "succes", message: "capture_ajoutee" };
}

/** Retire une capture : la ligne d'abord (droits et mission ouverte vérifiés par la base), puis le fichier. */
export async function supprimerCapture(_etat: EtatAction, formData: FormData): Promise<EtatAction> {
  await exigerMembre();
  const { id } = versObjet(formData);
  if (!estUuid(id ?? "")) return { statut: "erreur", message: "serveur" };

  const supabase = await clientServeur();
  const { data, error } = await supabase.from("pieces_jointes").delete().eq("id", id).select("chemin_stockage");
  if (error || !data?.length) return { statut: "erreur", message: codeDeRefus(error?.message) };
  await supabase.storage.from(BUCKET).remove([data[0].chemin_stockage as string]);
  refresh();
  return { statut: "succes", message: "capture_supprimee" };
}
