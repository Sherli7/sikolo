import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const DELAI_MAX_MS = 5000;

/**
 * Client Supabase avec la clé publique (anon), sans session : la RLS s'applique.
 * Renvoie null si la configuration manque, pour que le site s'affiche quand même.
 */
export function clientPublic(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !cle) return null;
  return createClient(url, cle, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (entree, init) => fetch(entree, { ...init, signal: init?.signal ?? AbortSignal.timeout(DELAI_MAX_MS) }),
    },
  });
}
