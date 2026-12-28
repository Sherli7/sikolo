import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Client service_role : contourne la RLS. Réservé à la gestion des comptes (invitation, blocage),
 * après vérification que l'appelant est administrateur actif, et aux deux envois publics limités
 * (enregistrer_essai_diagnostic pour le diagnostic express, deposer_demande pour le formulaire de contact). Jamais exposé au navigateur.
 */
export function clientAdmin(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !cle) throw new Error("NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY doivent être définis côté serveur.");
  return createClient(url, cle, { auth: { persistSession: false, autoRefreshToken: false } });
}
