import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));

const rpc = vi.fn();
const ecritures = vi.fn();
vi.mock("@/lib/supabase/serveur", () => ({
  clientServeur: async () => ({
    rpc,
    from: () => ({ upsert: ecritures, insert: ecritures, update: ecritures, delete: ecritures }),
  }),
}));
vi.mock("@/lib/espace/session", () => ({ exigerMembre: vi.fn(async () => ({ id: "x", role: "consultant" })), exigerAdmin: vi.fn() }));

const proposerTexte = vi.fn();
const iaConfiguree = vi.fn(() => true);
vi.mock("@/lib/ia/client", () => ({ proposerTexte: (...a: unknown[]) => proposerTexte(...a), iaConfiguree: () => iaConfiguree() }));

const chargerRapport = vi.fn();
vi.mock("@/lib/audit/construire-rapport", () => ({ chargerRapport: (...a: unknown[]) => chargerRapport(...a) }));

import { proposerPremierJet } from "@/lib/audit/actions-ia";

const MISSION = "11111111-1111-4111-8111-111111111111";
const REPOS = { statut: "repos" } as const;

function formulaire(champ: string) {
  const f = new FormData();
  f.set("mission_id", MISSION);
  f.set("champ", champ);
  return f;
}

function rapport(avecDonnees: boolean) {
  return {
    mission: { id: MISSION, titre: "T", etat: "en_cours" },
    donnees: {
      mission: { titre: "T", institution: "I", consultant: null },
      redaction: { contexte: "", synthese: "", conclusion: "" },
      criteres: [],
      observations: avecDonnees ? [{ id: "o", niveau: 1, critere_id: null, observe_le: "2026-12-01", nature: "fait_observe", support: "", constat: "Constat.", created_at: "", captures: [] }] : [],
      recommandations: [],
      actions: [],
    },
    captures: [],
    verification: [],
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({ error: null });
  iaConfiguree.mockReturnValue(true);
  chargerRapport.mockResolvedValue(rapport(true));
  proposerTexte.mockResolvedValue({ statut: "ok", texte: "Premier jet." });
});

describe("proposerPremierJet", () => {
  it("refuse un champ inconnu sans appeler la base", async () => {
    expect(await proposerPremierJet(REPOS, formulaire("contexte"))).toMatchObject({ statut: "erreur", message: "serveur" });
    expect(rpc).not.toHaveBeenCalled();
  });

  it("s'arrête au refus de la base, sans appeler l'IA", async () => {
    rpc.mockResolvedValue({ error: { message: "ia_non_autorisee" } });
    expect(await proposerPremierJet(REPOS, formulaire("synthese"))).toMatchObject({ statut: "erreur", champ: "synthese", message: "ia_non_autorisee" });
    expect(proposerTexte).not.toHaveBeenCalled();
  });

  it("n'appelle pas l'IA sans constat ni recommandation", async () => {
    chargerRapport.mockResolvedValue(rapport(false));
    expect(await proposerPremierJet(REPOS, formulaire("synthese"))).toMatchObject({ statut: "erreur", message: "ia_vide" });
    expect(proposerTexte).not.toHaveBeenCalled();
  });

  it("renvoie le texte proposé sans rien écrire en base", async () => {
    expect(await proposerPremierJet(REPOS, formulaire("conclusion"))).toEqual({ statut: "ok", champ: "conclusion", texte: "Premier jet." });
    expect(rpc).toHaveBeenCalledWith("demander_premier_jet", { m: MISSION, champ: "conclusion" });
    expect(ecritures).not.toHaveBeenCalled();
  });

  it("relaie l'erreur du modèle", async () => {
    proposerTexte.mockResolvedValue({ statut: "erreur", code: "refus" });
    expect(await proposerPremierJet(REPOS, formulaire("synthese"))).toMatchObject({ statut: "erreur", message: "ia_refus" });
    proposerTexte.mockResolvedValue({ statut: "erreur", code: "vide" });
    expect(await proposerPremierJet(REPOS, formulaire("synthese"))).toMatchObject({ statut: "erreur", message: "ia_indisponible" });
  });

  it("clé absente : message clair, sans appel", async () => {
    iaConfiguree.mockReturnValue(false);
    expect(await proposerPremierJet(REPOS, formulaire("synthese"))).toMatchObject({ statut: "erreur", message: "ia_cle_absente" });
    expect(proposerTexte).not.toHaveBeenCalled();
  });
});
