import { describe, expect, it } from "vitest";
import { estEnRetard, ordonnerPlan, schemaAction, schemaModificationAction, type ActionListee } from "@/lib/audit/plan-action";
import type { Intensite } from "@/lib/audit/recommandations";
import { validerFormulaire } from "@/lib/validation/espace";

describe("estEnRetard", () => {
  const j = "2026-12-14";
  it.each([
    ["2026-12-13", "a_faire", true],
    ["2026-12-13", "en_cours", true],
    ["2026-12-14", "a_faire", false],
    ["2026-12-13", "faite", false],
    ["2026-12-13", "abandonnee", false],
  ] as const)("échéance %s, statut %s ⇒ %s", (echeance, statut, attendu) => {
    expect(estEnRetard({ echeance, statut }, j)).toBe(attendu);
  });
});

describe("ordonnerPlan", () => {
  const reco = (id: string, effet_attendu: Intensite, effort: Intensite, depend_direction: boolean, jour: number) => ({
    id,
    effet_attendu,
    effort,
    depend_direction,
    created_at: `2026-12-0${jour}T10:00:00Z`,
  });
  const act = (id: string, recommandation_id: string, echeance: string, cree = "2026-12-10T10:00:00Z"): ActionListee => ({
    id,
    recommandation_id,
    intitule: id,
    responsable: "Direction",
    echeance,
    indicateur: "Indicateur",
    statut: "a_faire",
    created_at: cree,
  });

  it("suit l'ordre des recommandations, puis l'échéance, puis l'ancienneté ; ignore une action orpheline", () => {
    const recos = [reco("R1", "fort", "moyen", false, 1), reco("R2", "fort", "faible", true, 2), reco("R3", "fort", "faible", false, 3)];
    const actions = [
      act("R2-a", "R2", "2027-01-01"),
      act("R1-a", "R1", "2027-03-01"),
      act("orpheline", "R9", "2026-01-01"),
      act("R3-a", "R3", "2027-02-01"),
      act("R1-b", "R1", "2027-01-15"),
      act("R1-c-recente", "R1", "2027-03-01", "2026-12-12T10:00:00Z"),
    ];
    const plan = ordonnerPlan(recos, actions);
    expect(plan.map((l) => l.action.id)).toEqual(["R3-a", "R1-b", "R1-a", "R1-c-recente", "R2-a"]);
    expect(plan[0].recommandation.id).toBe("R3");
  });
});

describe("schemaAction", () => {
  const valide = { intitule: "Publier le calendrier", responsable: "Chargée de communication", echeance: "2027-01-15", indicateur: "Une publication par semaine" };
  const erreurs = (extra: Record<string, unknown>) => {
    const r = validerFormulaire(schemaAction, { ...valide, ...extra });
    return r.succes ? {} : r.erreurs;
  };

  it("en modification, le statut est exigé (pas de retour silencieux à « À faire »)", () => {
    const r = validerFormulaire(schemaModificationAction, valide);
    expect(r.succes ? {} : r.erreurs).toEqual({ statut: "statut" });
    const ok = validerFormulaire(schemaModificationAction, { ...valide, statut: "faite" });
    expect(ok.succes && ok.donnees.statut).toBe("faite");
  });

  it("statut absent ⇒ a_faire", () => {
    const r = validerFormulaire(schemaAction, valide);
    expect(r.succes && r.donnees.statut).toBe("a_faire");
  });

  it("refuse responsable ou indicateur vide, date impossible, intitulé de 301 caractères, statut inconnu", () => {
    expect(erreurs({ responsable: "  " }).responsable).toBe("responsable");
    expect(erreurs({ indicateur: "" }).indicateur).toBe("indicateur");
    expect(erreurs({ echeance: "2026-02-30" }).echeance).toBe("echeance");
    expect(erreurs({ echeance: "" }).echeance).toBe("echeance");
    expect(erreurs({ intitule: "x".repeat(301) }).intitule).toBe("intitule");
    expect(erreurs({ statut: "oubliee" }).statut).toBe("statut");
  });
});
