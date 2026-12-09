import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { clientServeur } from "@/lib/supabase/serveur";

const TYPES_ACCEPTES: EmailOtpType[] = ["invite", "recovery"];

/** Lien reçu par e-mail (invitation ou réinitialisation) : ouvre la session puis envoie choisir le mot de passe. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const destination = request.nextUrl.clone();
  destination.search = "";

  if (tokenHash && type && TYPES_ACCEPTES.includes(type)) {
    const supabase = await clientServeur();
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) {
      destination.pathname = "/espace/mot-de-passe";
      return NextResponse.redirect(destination);
    }
  }
  destination.pathname = "/espace/lien-expire";
  return NextResponse.redirect(destination);
}
