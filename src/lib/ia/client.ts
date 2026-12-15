import "server-only";
import Anthropic from "@anthropic-ai/sdk";

export type ResultatIa = { statut: "ok"; texte: string } | { statut: "erreur"; code: "cle_absente" | "refus" | "indisponible" | "vide" };

type ClientIa = Pick<Anthropic, "beta">;

const MODELE = "claude-opus-5-5";
const LIMITE = 6000;
const TEXTE_SIMULE = "Premier jet simulé.\n\nDeuxième paragraphe simulé.";

/** L'IA simulée n'existe que pour les tests de bout en bout ; jamais en service réel. */
function simulee(): boolean {
  return process.env.SIKOLO_E2E === "1" && process.env.SIKOLO_IA_SIMULEE === "1";
}

function cle(): string {
  return (process.env.ANTHROPIC_API_KEY ?? "").trim();
}

export function iaConfiguree(): boolean {
  return simulee() || cle() !== "";
}

/** Garde au plus 6 000 caractères (limite des champs), en coupant à une fin de paragraphe quand c'est possible. */
export function couperA6000(texte: string): string {
  if (texte.length <= LIMITE) return texte;
  const debut = texte.slice(0, LIMITE);
  const fin = debut.lastIndexOf("\n\n");
  return (fin > 0 ? debut.slice(0, fin) : debut).trimEnd();
}

/** Demande un texte au modèle, côté serveur uniquement. Ne lève jamais : renvoie un code d'erreur. */
export async function proposerTexte(consigne: { systeme: string; message: string }, client?: ClientIa): Promise<ResultatIa> {
  if (simulee()) return { statut: "ok", texte: TEXTE_SIMULE };
  if (!cle()) return { statut: "erreur", code: "cle_absente" };
  try {
    const ia = client ?? new Anthropic({ apiKey: cle(), timeout: 120_000, maxRetries: 1 });
    const reponse = await ia.beta.messages
      .stream({
        model: MODELE,
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "medium" },
        system: consigne.systeme,
        messages: [{ role: "user", content: consigne.message }],
      })
      .finalMessage();
    if (reponse.stop_reason === "refusal") return { statut: "erreur", code: "refus" };
    const texte = reponse.content
      .map((b) => (b.type === "text" ? b.text : ""))
      .join("")
      .trim();
    if (reponse.stop_reason === "max_tokens") {
      // Texte coupé par la limite : on ne garde que les paragraphes complets.
      const fin = texte.lastIndexOf("\n\n");
      if (fin <= 0) return { statut: "erreur", code: "indisponible" };
      return { statut: "ok", texte: couperA6000(texte.slice(0, fin).trimEnd()) };
    }
    if (!texte) return { statut: "erreur", code: "vide" };
    return { statut: "ok", texte: couperA6000(texte) };
  } catch {
    return { statut: "erreur", code: "indisponible" };
  }
}
