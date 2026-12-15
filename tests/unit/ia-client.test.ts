import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { couperA6000, iaConfiguree, proposerTexte } from "@/lib/ia/client";

const CONSIGNE = { systeme: "Consigne système", message: "Rédige." };

function fauxClient(reponse: unknown | Error) {
  const appels: Record<string, unknown>[] = [];
  const client = {
    beta: {
      messages: {
        stream: (params: Record<string, unknown>) => {
          appels.push(params);
          return { finalMessage: async () => { if (reponse instanceof Error) throw reponse; return reponse; } };
        },
      },
    },
  };
  return { client: client as never, appels };
}

const message = (texte: string, stop_reason = "end_turn") => ({ stop_reason, content: [{ type: "thinking", thinking: "" }, { type: "text", text: texte }] });

afterEach(() => vi.unstubAllEnvs());

describe("appel au modèle", () => {
  it("envoie la bonne requête", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
    const { client, appels } = fauxClient(message("Texte"));
    await proposerTexte(CONSIGNE, client);
    expect(appels[0]).toMatchObject({ model: "claude-opus-5-5", output_config: { effort: "medium" }, fallbacks: "default", system: "Consigne système" });
    expect(appels[0].betas).toContain("server-side-fallback-2026-07-01");
    expect(appels[0].max_tokens).toBe(16000);
    expect(appels[0].messages).toEqual([{ role: "user", content: "Rédige." }]);
  });

  it("renvoie le texte", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
    expect(await proposerTexte(CONSIGNE, fauxClient(message("  Premier jet.  ")).client)).toEqual({ statut: "ok", texte: "Premier jet." });
  });

  it("refus du modèle", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
    expect(await proposerTexte(CONSIGNE, fauxClient(message("", "refusal")).client)).toEqual({ statut: "erreur", code: "refus" });
  });

  it("réponse coupée par la limite : garde les paragraphes complets, sinon indisponible", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
    expect(await proposerTexte(CONSIGNE, fauxClient(message("Premier paragraphe.\n\nDeuxième inach", "max_tokens")).client)).toEqual({ statut: "ok", texte: "Premier paragraphe." });
    expect(await proposerTexte(CONSIGNE, fauxClient(message("Tout seul inach", "max_tokens")).client)).toEqual({ statut: "erreur", code: "indisponible" });
  });

  it("réponse vide et exception", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "cle-de-test");
    expect(await proposerTexte(CONSIGNE, fauxClient(message("   ")).client)).toEqual({ statut: "erreur", code: "vide" });
    expect(await proposerTexte(CONSIGNE, fauxClient(new Error("réseau")).client)).toEqual({ statut: "erreur", code: "indisponible" });
  });

  it("sans clé ni simulation : cle_absente, sans appel", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const { client, appels } = fauxClient(message("Texte"));
    expect(iaConfiguree()).toBe(false);
    expect(await proposerTexte(CONSIGNE, client)).toEqual({ statut: "erreur", code: "cle_absente" });
    expect(appels).toHaveLength(0);
  });

  it("coupe à 6000 caractères, à une fin de paragraphe", () => {
    const paragraphe = "a".repeat(999);
    const long = Array.from({ length: 7 }, () => paragraphe).join("\n\n");
    const coupe = couperA6000(long);
    expect(coupe.length).toBeLessThanOrEqual(6000);
    expect(coupe.endsWith(paragraphe)).toBe(true);
    expect(couperA6000("Court.")).toBe("Court.");
  });

  it("IA simulée seulement en e2e", async () => {
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("SIKOLO_IA_SIMULEE", "1");
    const { client, appels } = fauxClient(message("Texte"));
    expect(await proposerTexte(CONSIGNE, client)).toEqual({ statut: "erreur", code: "cle_absente" });
    vi.stubEnv("SIKOLO_E2E", "1");
    expect(iaConfiguree()).toBe(true);
    expect(await proposerTexte(CONSIGNE, client)).toEqual({ statut: "ok", texte: "Premier jet simulé.\n\nDeuxième paragraphe simulé." });
    expect(appels).toHaveLength(0);
  });
});
