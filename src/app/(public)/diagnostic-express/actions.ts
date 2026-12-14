"use server";

import { headers } from "next/headers";
import { diagnostiquer, type ResultatDiagnostic } from "@/lib/diagnostic/diagnostiquer";
import { hotesDeTest, lireSansDanger } from "@/lib/diagnostic/lecture";
import { essaiPermis } from "@/lib/diagnostic/limite";

export type EtatDiagnostic = (ResultatDiagnostic | { statut: "repos" }) & { saisie?: string };

/** Lance le diagnostic express d'une adresse. Rien n'est enregistré, hormis l'empreinte du visiteur pour la limite d'essais. */
export async function analyserSite(_etat: EtatDiagnostic, formData: FormData): Promise<EtatDiagnostic> {
  const saisie = String(formData.get("adresse") ?? "").slice(0, 500);
  const sel = process.env.DIAGNOSTIC_SEL;
  if (!sel) {
    console.error("Diagnostic express : DIAGNOSTIC_SEL n'est pas défini.");
    return { statut: "erreur", message: "serveur", saisie };
  }
  const entetes = await headers();
  const ip = entetes.get("x-forwarded-for")?.split(",")[0]?.trim() || entetes.get("x-real-ip")?.trim() || "inconnue";
  const resultat = await diagnostiquer(saisie, {
    ip,
    sel,
    hotesAutorises: hotesDeTest(process.env),
    permis: essaiPermis,
    lire: lireSansDanger,
  });
  return { ...resultat, saisie };
}
