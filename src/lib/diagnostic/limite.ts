import "server-only";
import { createHash } from "node:crypto";
import { clientAdmin } from "@/lib/supabase/admin";

/** Empreinte d'un visiteur : SHA-256 du sel secret et de l'IP. L'IP n'est jamais enregistrée en clair. */
export function empreinteDe(ip: string, sel: string): string {
  return createHash("sha256").update(`${sel}:${ip}`).digest("hex");
}

/** Enregistre l'essai s'il est permis. `null` : base injoignable (le diagnostic est alors refusé). */
export async function essaiPermis(empreinte: string): Promise<boolean | null> {
  try {
    const { data, error } = await clientAdmin().rpc("enregistrer_essai_diagnostic", { p_empreinte: empreinte });
    if (error) {
      console.error("Limite du diagnostic express :", error.code ?? "inconnu");
      return null;
    }
    return data === true;
  } catch {
    return null;
  }
}
