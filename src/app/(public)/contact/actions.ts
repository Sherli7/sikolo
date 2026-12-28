"use server";

import { clientAdmin } from "@/lib/supabase/admin";
import { traiterDemande, type EtatFormulaire, type Inserer } from "@/lib/demande/traiter";
import { empreinteDe, ipDuVisiteur } from "@/lib/visiteur";

const DELAI_MAX_MS = 5000;

const insererDemande: Inserer = async (d) => {
  const sel = process.env.DIAGNOSTIC_SEL;
  if (!sel) {
    console.error("Demande de diagnostic non enregistrée : DIAGNOSTIC_SEL n'est pas défini.");
    return { ok: false };
  }
  const { data, error } = await clientAdmin()
    .rpc("deposer_demande", { p_empreinte: empreinteDe(await ipDuVisiteur(), sel), p_demande: d })
    .abortSignal(AbortSignal.timeout(DELAI_MAX_MS));
  // On journalise le code d'erreur seulement, jamais le contenu de la demande.
  if (error) console.error("Demande de diagnostic non enregistrée :", error.code ?? "inconnu");
  return { ok: data === true, limite: !error && data === false };
};

export async function soumettreDemande(_etat: EtatFormulaire, formData: FormData): Promise<EtatFormulaire> {
  return traiterDemande(formData, { inserer: insererDemande });
}
