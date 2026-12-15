import type { SupabaseClient } from "@supabase/supabase-js";
import { urlDuSite } from "@/lib/site";

// Pas de « server-only » ici : la commande d'amorçage (scripts/inviter-admin.mts) utilise aussi ce module.
// Le client service_role est toujours fourni par l'appelant.

export type EntreeInvitation = { nom: string; email: string; role: "admin" | "consultant" | "client"; institution_id?: string };

export type ResultatInvitation = { ok: true } | { ok: false; erreur: "deja_membre" | "envoi" | "institution" };

/** Échappe \\, % et _ pour qu'un motif « ilike » ne compare que le texte exact (sans tenir compte de la casse). */
export function echapperMotif(texte: string): string {
  return texte.replace(/[\\%_]/g, (c) => `\\${c}`);
}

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
  const { data: existant } = await admin.from("profils").select("id").ilike("email", echapperMotif(entree.email)).maybeSingle();
  if (existant) return { ok: false, erreur: "deja_membre" };
  // Un compte client exige une institution existante : vérifiée avant l'envoi de l'e-mail.
  if (entree.role === "client") {
    const { data: institution } = await admin.from("institutions").select("id").eq("id", entree.institution_id ?? "").maybeSingle();
    if (!institution) return { ok: false, erreur: "institution" };
  }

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
    institution_id: entree.role === "client" ? (entree.institution_id ?? null) : null,
  });
  if (erreurProfil) {
    console.error("Profil de l'invitation :", erreurProfil.code);
    await admin.auth.admin.deleteUser(data.user.id);
    return { ok: false, erreur: "envoi" };
  }
  return { ok: true };
}

type Resultat<E extends string = string> = { ok: true } | { ok: false; erreur?: E };

/**
 * Désactive ou réactive un compte : le profil d'abord (la base vérifie soi-même et dernier administrateur),
 * puis le blocage Auth. Si le blocage échoue, le profil est remis comme avant et l'échec est signalé.
 */
export async function changerActivation({
  actif,
  profils,
  auth,
}: {
  actif: boolean;
  profils: { modifier: (actif: boolean) => Promise<Resultat> };
  auth: { bloquer: (bloque: boolean) => Promise<Resultat> };
}): Promise<{ ok: true } | { ok: false; erreur: string }> {
  const profil = await profils.modifier(actif);
  if (!profil.ok) return { ok: false, erreur: profil.erreur ?? "serveur" };
  const blocage = await auth.bloquer(!actif);
  if (!blocage.ok) {
    await profils.modifier(!actif);
    return { ok: false, erreur: "serveur" };
  }
  return { ok: true };
}
