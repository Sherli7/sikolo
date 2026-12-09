import type { SupabaseClient } from "@supabase/supabase-js";
import { urlDuSite } from "@/lib/site";

// Pas de « server-only » ici : la commande d'amorçage (scripts/inviter-admin.mts) utilise aussi ce module.
// Le client service_role est toujours fourni par l'appelant.

export type EntreeInvitation = { nom: string; email: string; role: "admin" | "consultant" };

export type ResultatInvitation = { ok: true } | { ok: false; erreur: "deja_membre" | "envoi" };

export function lienDeConfirmation(): string {
  return `${urlDuSite()}/espace/auth/confirmer`;
}

/**
 * Envoie l'invitation (e-mail Supabase) puis crée le profil.
 * Si le profil ne peut pas être enregistré, le compte Auth créé est supprimé : pas de compte orphelin.
 */
export async function inviterMembre(
  entree: EntreeInvitation,
  invitePar: string | null,
  deps: { admin: SupabaseClient },
): Promise<ResultatInvitation> {
  const { admin } = deps;
  // Supabase renvoie l'invitation à un compte non encore activé au lieu de refuser : on vérifie d'abord les profils.
  const { data: existant } = await admin.from("profils").select("id").ilike("email", entree.email).maybeSingle();
  if (existant) return { ok: false, erreur: "deja_membre" };

  const { data, error } = await admin.auth.admin.inviteUserByEmail(entree.email, { redirectTo: lienDeConfirmation() });
  if (error || !data.user) {
    if (error?.code === "email_exists" || error?.status === 422) return { ok: false, erreur: "deja_membre" };
    console.error("Invitation :", error?.code ?? error?.status);
    return { ok: false, erreur: "envoi" };
  }

  const { error: erreurProfil } = await admin.from("profils").insert({
    id: data.user.id,
    nom: entree.nom,
    email: entree.email,
    role: entree.role,
    invite_par: invitePar,
  });
  if (erreurProfil) {
    console.error("Profil de l'invitation :", erreurProfil.code);
    await admin.auth.admin.deleteUser(data.user.id);
    return { ok: false, erreur: "envoi" };
  }
  return { ok: true };
}
