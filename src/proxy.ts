import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { configurationSupabase, optionsCookiesSession } from "@/lib/supabase/cookies";

// Pages de l'espace accessibles sans session.
const PAGES_SANS_SESSION = ["/espace/connexion", "/espace/mot-de-passe-oublie", "/espace/lien-expire", "/espace/auth/confirmer", "/espace/mot-de-passe"];

/**
 * Rafraîchit la session Supabase sur /espace/* et renvoie vers la connexion quand elle manque.
 * Ce n'est pas la barrière de sécurité : chaque page vérifie le membre, et la RLS a le dernier mot.
 */
export async function proxy(request: NextRequest) {
  let reponse = NextResponse.next({ request });
  const { url, cle } = configurationSupabase();
  const supabase = createServerClient(url, cle, {
    cookieOptions: optionsCookiesSession(),
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (aEcrire, entetes) => {
        for (const { name, value } of aEcrire) request.cookies.set(name, value);
        reponse = NextResponse.next({ request });
        for (const { name, value, options } of aEcrire) reponse.cookies.set(name, value, options);
        for (const [nom, valeur] of Object.entries(entetes ?? {})) reponse.headers.set(nom, valeur);
      },
    },
  });

  const { data } = await supabase.auth.getUser();
  const chemin = request.nextUrl.pathname.replace(/\/+$/, "");
  if (!data.user && !PAGES_SANS_SESSION.includes(chemin)) {
    const connexion = request.nextUrl.clone();
    connexion.pathname = "/espace/connexion";
    connexion.search = "";
    const redirection = NextResponse.redirect(connexion);
    for (const c of reponse.cookies.getAll()) redirection.cookies.set(c);
    return redirection;
  }
  return reponse;
}

export const config = {
  matcher: ["/espace", "/espace/:path*"],
};
