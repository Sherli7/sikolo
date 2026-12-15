import { describe, expect, it } from "vitest";
import { schemaPlanClient } from "@/lib/client/plan";

const action = { id: "a1", intitule: "Rédiger la fiche", responsable: "Direction", echeance: "2027-01-15", indicateur: "Fiche signée", statut: "a_faire", en_retard: true };
const plan = [
  { id: "r1", intitule: "Nommer un responsable", groupe: "seul", actions: [action] },
  { id: "r2", intitule: "Voter un budget", groupe: "direction", actions: [] },
];

describe("schemaPlanClient", () => {
  it("accepte un plan conforme", () => {
    expect(schemaPlanClient.safeParse(plan).success).toBe(true);
  });

  it("refuse un statut inconnu", () => {
    expect(schemaPlanClient.safeParse([{ ...plan[0], actions: [{ ...action, statut: "perdue" }] }]).success).toBe(false);
  });

  it("refuse un groupe inconnu", () => {
    expect(schemaPlanClient.safeParse([{ ...plan[1], groupe: "partenaire" }]).success).toBe(false);
  });

  it("refuse un champ manquant", () => {
    const sansResponsable: Partial<typeof action> = { ...action };
    delete sansResponsable.responsable;
    expect(schemaPlanClient.safeParse([{ ...plan[0], actions: [sansResponsable] }]).success).toBe(false);
  });
});
