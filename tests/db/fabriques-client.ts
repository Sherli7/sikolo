import { randomUUID } from "node:crypto";
import type { MembreDeTest } from "./comptes";

export const PDF_DE_TEST = new TextEncoder().encode("%PDF-1.4\n% rapport de test\n");

/** Date du jour à Douala, décalée de `decalage` jours (AAAA-MM-JJ). */
export const jourDouala = (decalage = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala" }).format(new Date(Date.now() + decalage * 86_400_000));

async function ok<T = { id: string }>(p: PromiseLike<{ data: unknown; error: unknown }>): Promise<T> {
  const { data, error } = await p;
  if (error || data === null) throw error instanceof Error ? error : new Error(JSON.stringify(error ?? "aucune donnée"));
  return data as T;
}

export async function recommander(qui: MembreDeTest, mission: string, r: { intitule: string; effet: "faible" | "moyen" | "fort"; effort?: "faible" | "moyen" | "fort"; depend?: boolean; description?: string }) {
  return (await ok(
    qui.client.rpc("enregistrer_recommandation", {
      p_id: null,
      p_mission: mission,
      p_intitule: r.intitule,
      p_description: r.description ?? "",
      p_effet: r.effet,
      p_effort: r.effort ?? "moyen",
      p_depend: r.depend ?? false,
      p_observations: [] as string[],
    }),
  )) as string;
}

export async function prevoirAction(qui: MembreDeTest, recommandation: string, a: { intitule: string; echeance: string; statut?: string }) {
  const ligne = await ok(
    qui.client
      .from("actions")
      .insert({ recommandation_id: recommandation, intitule: a.intitule, responsable: "Chargée de communication", echeance: a.echeance, indicateur: "Une publication par semaine" })
      .select("id")
      .single(),
  );
  if (a.statut) await ok(qui.client.from("actions").update({ statut: a.statut }).eq("id", ligne.id).select("id"));
  return ligne.id as string;
}

/** Dépose un PDF de test et enregistre la version ; renvoie l'id et le chemin. */
export async function deposerVersion(qui: MembreDeTest, mission: string, version: number) {
  const chemin = `missions/${mission}/${randomUUID()}.pdf`;
  await ok(qui.client.storage.from("rapports").upload(chemin, PDF_DE_TEST, { contentType: "application/pdf", upsert: false }) as never);
  const ligne = await ok(qui.client.from("rapports").insert({ mission_id: mission, version, chemin_stockage: chemin, taille: PDF_DE_TEST.length }).select("id").single());
  return { id: ligne.id as string, chemin };
}

export async function mettreADisposition(qui: MembreDeTest, rapport: string) {
  await ok(qui.client.from("rapports_client").insert({ rapport_id: rapport }).select("rapport_id"));
}
