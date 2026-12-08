import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { clientServeur } from "@/lib/supabase/serveur";

export type RoleEquipe = "admin" | "consultant";

export type Membre = { id: string; nom: string; email: string; role: RoleEquipe };

/** Membre actif de l'équipe connecté, ou null (session absente, profil inactif ou rôle client). Une lecture par requête. */
export const membreConnecte = cache(async (): Promise<Membre | null> => {
  const supabase = await clientServeur();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const { data: profil } = await supabase
    .from("profils")
    .select("id, nom, email, role, actif")
    .eq("id", data.user.id)
    .maybeSingle();
  if (!profil || !profil.actif || (profil.role !== "admin" && profil.role !== "consultant")) return null;
  return { id: profil.id, nom: profil.nom, email: profil.email, role: profil.role };
});

export async function exigerMembre(): Promise<Membre> {
  const membre = await membreConnecte();
  if (!membre) redirect("/espace/connexion");
  return membre;
}

export async function exigerAdmin(): Promise<Membre> {
  const membre = await exigerMembre();
  if (membre.role !== "admin") redirect("/espace");
  return membre;
}
