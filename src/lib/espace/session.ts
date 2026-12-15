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

export type ClientConnecte = { id: string; nom: string; email: string; institution: string };

/** Compte client actif connecté, ou null. Lu par la fonction client_profil (le client ne lit pas la table des profils). */
export const clientConnecte = cache(async (): Promise<ClientConnecte | null> => {
  const supabase = await clientServeur();
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) return null;
  const { data: lignes } = await supabase.rpc("client_profil");
  const profil = (lignes as { nom: string; email: string; institution: string }[] | null)?.[0];
  return profil ? { id: data.user.id, ...profil } : null;
});

/** Membre de l'équipe ; un client est renvoyé vers son espace, sinon vers la connexion. */
export async function exigerMembre(): Promise<Membre> {
  const membre = await membreConnecte();
  if (membre) return membre;
  if (await clientConnecte()) redirect("/espace/client");
  redirect("/espace/connexion");
}

/** Compte client ; un membre de l'équipe est renvoyé vers son espace, sinon vers la connexion. */
export async function exigerClient(): Promise<ClientConnecte> {
  const client = await clientConnecte();
  if (client) return client;
  if (await membreConnecte()) redirect("/espace");
  redirect("/espace/connexion");
}

export async function exigerAdmin(): Promise<Membre> {
  const membre = await exigerMembre();
  if (membre.role !== "admin") redirect("/espace");
  return membre;
}
