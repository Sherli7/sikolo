import "server-only";
import { clientAdmin } from "@/lib/supabase/admin";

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
