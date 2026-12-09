import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

/** Noms des profils de l'équipe, par identifiant (lecture permise à toute l'équipe par la RLS). */
export async function nomsDesProfils(supabase: SupabaseClient, ids: (string | null | undefined)[]): Promise<Map<string, string>> {
  const uniques = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (uniques.length === 0) return new Map();
  const { data } = await supabase.from("profils").select("id, nom").in("id", uniques);
  return new Map((data ?? []).map((p) => [p.id as string, p.nom as string]));
}

/** Membres actifs de l'équipe à qui l'on peut assigner une demande ou une mission. */
export async function membresAssignables(supabase: SupabaseClient): Promise<{ id: string; nom: string }[]> {
  const { data } = await supabase.from("profils").select("id, nom").in("role", ["admin", "consultant"]).eq("actif", true).order("nom");
  return (data ?? []) as { id: string; nom: string }[];
}
