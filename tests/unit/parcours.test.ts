import { describe, expect, it } from "vitest";
import fr from "../../messages/fr.json";
import { ETAPES, PHASES, etapesDeLaPhase, phaseDeLEtape } from "@/lib/espace/parcours";

describe("parcours client (figure 19)", () => {
  it("rattache chaque étape à sa phase", () => {
    expect(phaseDeLEtape(1)).toBe("avant_vente");
    expect(phaseDeLEtape(5)).toBe("avant_vente");
    expect(phaseDeLEtape(6)).toBe("engagement");
    expect(phaseDeLEtape(9)).toBe("realisation");
    expect(phaseDeLEtape(10)).toBe("bilan_fidelisation");
    expect(phaseDeLEtape(11)).toBe("bilan_fidelisation");
  });

  it("liste les étapes d'une phase, dans l'ordre", () => {
    expect(etapesDeLaPhase("engagement")).toEqual([6, 7]);
    expect(PHASES.flatMap(etapesDeLaPhase)).toEqual([...ETAPES]);
  });

  it("reprend les libellés mot pour mot", () => {
    const p = (fr as unknown as { espace: { parcours: { etapes: Record<string, string>; phases: Record<string, string> } } }).espace.parcours;
    expect(ETAPES.map((e) => p.etapes[String(e)])).toEqual([
      "Prospection",
      "Prise de contact",
      "Diagnostic initial",
      "Rendez-vous",
      "Proposition commerciale",
      "Contrat",
      "Onboarding",
      "Prestation",
      "Reporting",
      "Évaluation",
      "Fidélisation",
    ]);
    expect(PHASES.map((ph) => p.phases[ph])).toEqual(["avant-vente", "engagement", "réalisation", "bilan et fidélisation"]);
  });
});
