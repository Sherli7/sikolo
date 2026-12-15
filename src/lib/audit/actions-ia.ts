"use server";

import { codeDeRefus } from "@/lib/espace/erreurs";
import { estUuid } from "@/lib/espace/format";
import { exigerMembre } from "@/lib/espace/session";
import { iaConfiguree, proposerTexte } from "@/lib/ia/client";
import { construireConsigne, estVide, extraireDonneesIa, type ChampIa } from "@/lib/ia/donnees";
import { clientServeur } from "@/lib/supabase/serveur";
import { chargerRapport } from "./construire-rapport";

export type EtatProposition = { statut: "repos" } | { statut: "ok"; champ: ChampIa; texte: string } | { statut: "erreur"; champ?: ChampIa; message: string };

function estChampIa(v: string | undefined): v is ChampIa {
  return v === "synthese" || v === "conclusion";
}

/**
 * Premier jet de la synthèse ou de la conclusion, proposé par l'IA. Rien n'est enregistré :
 * le texte revient à la page, où une personne le relit, le reprend ou l'écarte.
 * La base vérifie d'abord l'accord, le périmètre et l'état de la mission, et note la demande au journal.
 */
export async function proposerPremierJet(_etat: EtatProposition, formData: FormData): Promise<EtatProposition> {
  await exigerMembre();
  const missionId = String(formData.get("mission_id") ?? "");
  const champ = String(formData.get("champ") ?? "");
  if (!estUuid(missionId) || !estChampIa(champ)) return { statut: "erreur", message: "serveur" };

  const supabase = await clientServeur();
  const { error } = await supabase.rpc("demander_premier_jet", { m: missionId, champ });
  if (error) return { statut: "erreur", champ, message: codeDeRefus(error.message) };
  if (!iaConfiguree()) return { statut: "erreur", champ, message: "ia_cle_absente" };

  const rapport = await chargerRapport(supabase, missionId);
  if (!rapport) return { statut: "erreur", champ, message: "introuvable" };
  const donnees = extraireDonneesIa(rapport.donnees);
  if (estVide(donnees)) return { statut: "erreur", champ, message: "ia_vide" };

  const resultat = await proposerTexte(construireConsigne(donnees, champ));
  if (resultat.statut === "erreur") return { statut: "erreur", champ, message: resultat.code === "vide" ? "ia_indisponible" : `ia_${resultat.code}` };
  return { statut: "ok", champ, texte: resultat.texte };
}
