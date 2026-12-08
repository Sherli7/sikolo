import "server-only";
import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient } from "@supabase/supabase-js";
import { io } from "next/cache";
import { cookies } from "next/headers";
import { configurationSupabase, optionsCookiesSession } from "./cookies";

/**
 * Client Supabase lié à la session de la personne connectée (cookies) : la RLS s'applique avec ses droits.
 * Un nouveau client par requête. Dans un Server Component, l'écriture des cookies est impossible :
 * le rafraîchissement de session est alors assuré par src/proxy.ts.
 */
export async function clientServeur(): Promise<SupabaseClient> {
  const magasin = await cookies();
  // Supabase lit l'heure (validité des jetons) : à faire au moment de la requête, jamais au pré-rendu.
  await io();
  const { url, cle } = configurationSupabase();
  return createServerClient(url, cle, {
    cookieOptions: optionsCookiesSession(),
    cookies: {
      getAll: () => magasin.getAll(),
      setAll: (aEcrire) => {
        try {
          for (const { name, value, options } of aEcrire) magasin.set(name, value, options);
        } catch {
          // Server Component : lecture seule, le proxy rafraîchit la session.
        }
      },
    },
  });
}
