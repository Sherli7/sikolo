import { describe, expect, it } from "vitest";
import type { Critere } from "@/lib/audit/grille";
import { assemblerRapport, FIGURES_MAX, limiterFigures, rapportComplet, verifierRapport, type DonneesRapport } from "@/lib/audit/rapport";

const complet = { synthese: "Synthèse.", nbObservations: 3, recommandations: [{ intitule: "R1", nbActions: 1 }], nbFigures: 2 };

describe("verifierRapport", () => {
  it("rapport complet : cinq points faits, dans l'ordre", () => {
    const points = verifierRapport(complet);
    expect(points.map((p) => [p.code, p.ok])).toEqual([
      ["synthese", true],
      ["observation", true],
      ["recommandation", true],
      ["actions", true],
      ["figures", true],
    ]);
    expect(rapportComplet(points)).toBe(true);
  });

  it("bloque : synthèse vide, recommandations sans action (nommées), trop de figures", () => {
    const points = verifierRapport({
      synthese: "   ",
      nbObservations: 0,
      recommandations: [
        { intitule: "R1", nbActions: 0 },
        { intitule: "R2", nbActions: 2 },
        { intitule: "R3", nbActions: 0 },
      ],
      nbFigures: FIGURES_MAX + 1,
    });
    expect(points.filter((p) => !p.ok).map((p) => p.code)).toEqual(["synthese", "observation", "actions", "figures"]);
    expect(points.find((p) => p.code === "actions")?.details).toEqual(["R1", "R3"]);
    expect(rapportComplet(points)).toBe(false);
    expect(rapportComplet(verifierRapport({ ...complet, recommandations: [] }))).toBe(false);
  });
});

const critere = (id: string, niveau: 1 | 2 | 3, ordre: number, actif = true): Critere => ({ id, niveau, code: id, libelle: `Critère ${id}`, aide: "", ordre, actif });

const donnees = (): DonneesRapport => ({
  mission: { titre: "Audit 2026", institution: "Institut de test", consultant: "Consultante" },
  redaction: { contexte: "", synthese: "Synthèse.", conclusion: "" },
  criteres: [critere("c1a", 1, 1), critere("c1b", 1, 2), critere("c1c", 1, 3), critere("c1z", 1, 4, false), critere("c2a", 2, 1)],
  observations: [
    { id: "o2", niveau: 2, critere_id: "c2a", observe_le: "2026-11-03", nature: "fait_observe", support: "Site web", constat: "Constat o2", created_at: "2026-11-03T10:00:00Z", captures: [
      { id: "p2b", legende: "Seconde", capture_le: "2026-11-04", chemin: "x/b.png" },
      { id: "p2a", legende: "Première", capture_le: "2026-11-03", chemin: "x/a.png" },
    ] },
    { id: "o1", niveau: 1, critere_id: "c1b", observe_le: "2026-10-28", nature: "declaration", support: "Entretien", constat: "Constat o1", created_at: "2026-10-28T10:00:00Z", captures: [
      { id: "p1", legende: "Organigramme", capture_le: "2026-10-28", chemin: "x/c.png" },
    ] },
    { id: "o3", niveau: 1, critere_id: "c1a", observe_le: "2026-11-10", nature: "fait_observe", support: "Facebook", constat: "Constat o3", created_at: "2026-11-10T10:00:00Z", captures: [] },
    { id: "o4", niveau: 1, critere_id: null, observe_le: "2026-11-01", nature: "perception", support: "Site web", constat: "Hors grille", created_at: "2026-11-01T10:00:00Z", captures: [] },
  ],
  recommandations: [
    { id: "R1", intitule: "Plan de publication", description: "", effet_attendu: "fort", effort: "moyen", depend_direction: false, created_at: "2026-12-01T10:00:00Z", observations: ["o2", "o1"] },
    { id: "R2", intitule: "Accès Facebook", description: "", effet_attendu: "fort", effort: "faible", depend_direction: true, created_at: "2026-12-02T10:00:00Z", observations: [] },
    { id: "R3", intitule: "Agenda", description: "", effet_attendu: "fort", effort: "faible", depend_direction: false, created_at: "2026-12-03T10:00:00Z", observations: [] },
  ],
  actions: [
    { id: "a1", recommandation_id: "R1", intitule: "Calendrier", responsable: "Com", echeance: "2027-02-01", indicateur: "Publié", statut: "faite", created_at: "2026-12-05T10:00:00Z" },
    { id: "a2", recommandation_id: "R3", intitule: "Mise en ligne", responsable: "Scolarité", echeance: "2027-03-01", indicateur: "En ligne", statut: "a_faire", created_at: "2026-12-05T10:00:00Z" },
  ],
});

describe("assemblerRapport", () => {
  it("période de la première à la dernière observation ; null sans observation", () => {
    expect(assemblerRapport(donnees()).periode).toEqual({ debut: "2026-10-28", fin: "2026-11-10" });
    expect(assemblerRapport({ ...donnees(), observations: [] }).periode).toBeNull();
  });

  it("constats par critère dans l'ordre de la grille, autres constats à part, critères actifs non observés listés", () => {
    const n1 = assemblerRapport(donnees()).niveaux[1];
    expect(n1.criteres.map((c) => c.libelle)).toEqual(["Critère c1a", "Critère c1b"]);
    expect(n1.autres.map((o) => o.constat)).toEqual(["Hors grille"]);
    expect(n1.nonObserves).toEqual(["Critère c1c"]);
  });

  it("figures numérotées dans l'ordre d'apparition (niveau, critère, date, capture) et reportées sur les constats", () => {
    const m = assemblerRapport(donnees());
    expect(m.figures.map((f) => [f.numero, f.captureId, f.niveau])).toEqual([
      [1, "p1", 1],
      [2, "p2a", 2],
      [3, "p2b", 2],
    ]);
    expect(m.niveaux[1].criteres[1].observations[0].figures).toEqual([1]);
    expect(m.niveaux[2].criteres[0].observations[0].figures).toEqual([2, 3]);
    expect(m.figures[0]).toMatchObject({ legende: "Organigramme", support: "Entretien", capture_le: "2026-10-28" });
  });

  it("comptages par niveau et par nature ; supports dédoublonnés et triés", () => {
    const m = assemblerRapport(donnees());
    expect(m.comptages[1]).toEqual({ fait_observe: 1, declaration: 1, prescription: 0, perception: 1 });
    expect(m.comptages[3]).toEqual({ fait_observe: 0, declaration: 0, prescription: 0, perception: 0 });
    expect(m.supports).toEqual(["Entretien", "Facebook", "Site web"]);
  });

  it("recommandations dans l'ordre du classement, avec le niveau et la date de leurs constats", () => {
    const m = assemblerRapport(donnees());
    expect(m.recommandations.seul.map((r) => r.intitule)).toEqual(["Agenda", "Plan de publication"]);
    expect(m.recommandations.direction.map((r) => r.intitule)).toEqual(["Accès Facebook"]);
    expect(m.recommandations.seul[1].constats).toEqual([
      { niveau: 1, date: "2026-10-28" },
      { niveau: 2, date: "2026-11-03" },
    ]);
  });

  it("plan d'action ordonné, sans statut", () => {
    const m = assemblerRapport(donnees());
    expect(m.plan).toEqual([
      { recommandation: "Agenda", intitule: "Mise en ligne", responsable: "Scolarité", echeance: "2027-03-01", indicateur: "En ligne" },
      { recommandation: "Plan de publication", intitule: "Calendrier", responsable: "Com", echeance: "2027-02-01", indicateur: "Publié" },
    ]);
  });
});

describe("limiterFigures", () => {
  it("aperçu : ne garde que les FIGURES_MAX premières figures, numérotées sans trou ni renvoi orphelin", () => {
    const d = donnees();
    d.observations[0].captures = Array.from({ length: FIGURES_MAX + 3 }, (_, i) => ({ id: `q${String(i).padStart(2, "0")}`, legende: "", capture_le: "2026-11-03", chemin: `x/${i}.png` }));
    const m = assemblerRapport(limiterFigures(d, FIGURES_MAX));
    expect(m.figures).toHaveLength(FIGURES_MAX);
    expect(m.figures.map((f) => f.numero)).toEqual(Array.from({ length: FIGURES_MAX }, (_, i) => i + 1));
    const renvois = [1, 2, 3].flatMap((n) => m.niveaux[n as 1 | 2 | 3].criteres.flatMap((c) => c.observations.flatMap((o) => o.figures)));
    expect(Math.max(...renvois)).toBe(FIGURES_MAX);
    expect(limiterFigures(donnees(), FIGURES_MAX)).toEqual(donnees());
  });
});

describe("captures du rapport en défaut", () => {
  it("un fichier absent (400 ou 404) est manquant ; toute autre erreur est une panne du stockage", async () => {
    const { etatTelechargement } = await import("@/lib/audit/rapport");
    expect(etatTelechargement(null)).toBe("ok");
    expect(etatTelechargement({ status: 400 })).toBe("manquante");
    expect(etatTelechargement({ status: 404 })).toBe("manquante");
    expect(etatTelechargement({ status: 503 })).toBe("indisponible");
    expect(etatTelechargement({})).toBe("indisponible");
  });

  it("nomme les figures en cause par leur numéro et leur légende", async () => {
    const { designerFigures } = await import("@/lib/audit/rapport");
    expect(designerFigures([{ numero: 7, legende: "Page d’accueil" }, { numero: 3, legende: "  " }])).toBe("3, 7 « Page d’accueil »");
  });
});
