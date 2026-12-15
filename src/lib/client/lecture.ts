import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { schemaPlanClient, type RecommandationClient } from "./plan";

export type { ActionClient, RecommandationClient } from "./plan";

/** Lectures de l'espace client : uniquement par les fonctions client_*, avec la session du client. */

export type MissionClient = {
  id: string;
  titre: string;
  etat: "en_cours" | "terminee" | "abandonnee";
  date_debut: string | null;
  date_fin: string | null;
  cloturee_le: string | null;
  versions: number;
  plan_disponible: boolean;
  actions_total: number | null;
  actions_faites: number | null;
  actions_en_retard: number | null;
};

export type RapportClient = { id: string; version: number; genere_le: string; taille: number; disponible_le: string; chemin_stockage: string };

export async function lireMissions(supabase: SupabaseClient): Promise<MissionClient[]> {
  const { data, error } = await supabase.rpc("client_missions");
  if (error) throw new Error(`Missions du client : ${error.code}`);
  return (data ?? []) as MissionClient[];
}

/** Plan d'action, ou null s'il n'est pas (encore) disponible ou si sa forme est inattendue. */
export async function lirePlan(supabase: SupabaseClient, missionId: string): Promise<RecommandationClient[] | null> {
  const { data, error } = await supabase.rpc("client_plan", { p_mission: missionId });
  if (error) throw new Error(`Plan du client : ${error.code}`);
  if (data === null) return null;
  const r = schemaPlanClient.safeParse(data);
  if (!r.success) {
    console.error("Plan du client : forme inattendue");
    return null;
  }
  return r.data;
}

/** Versions mises à disposition (le lien de téléchargement est signé au clic, par la route rapports/[rapportId]). */
export async function lireRapports(supabase: SupabaseClient, missionId: string): Promise<RapportClient[]> {
  const { data, error } = await supabase.rpc("client_rapports", { p_mission: missionId });
  if (error) throw new Error(`Rapports du client : ${error.code}`);
  return (data ?? []) as RapportClient[];
}
