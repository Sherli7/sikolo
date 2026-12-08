import type { CookieOptionsWithName } from "@supabase/ssr";
import { urlDuSite } from "@/lib/site";

/** Cookies de session : jamais lisibles par JavaScript, envoyés seulement en HTTPS quand le site l'est. */
export function optionsCookiesSession(): CookieOptionsWithName {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: urlDuSite().startsWith("https://"),
    path: "/",
  };
}

export function configurationSupabase(): { url: string; cle: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !cle) throw new Error("NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY doivent être définis.");
  return { url, cle };
}
