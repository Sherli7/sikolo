import { createTranslator } from "next-intl";
import { extractText } from "unpdf";
import { describe, expect, it } from "vitest";
import fr from "../../messages/fr.json";
import type { Traduire } from "@/lib/audit/pdf/document-rapport";
import { rendreRapportPdf } from "@/lib/audit/pdf/rendre";
import type { ModeleRapport } from "@/lib/audit/rapport";

// PNG de 1 × 1 pixel.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64");
const t = createTranslator({ locale: "fr", messages: fr, namespace: "rapportPdf" }) as unknown as Traduire;
const zero = { fait_observe: 0, declaration: 0, prescription: 0, perception: 0 };

const modele = (extra: Partial<ModeleRapport> = {}): ModeleRapport => ({
  mission: { titre: "Audit de la communication 2026", institution: "Institut de test", consultant: "Consultante Test" },
  redaction: { contexte: "Le mandat porte sur le site et les réseaux.", synthese: "La communication est irrégulière.", conclusion: "Un plan simple suffit." },
  periode: { debut: "2026-10-28", fin: "2026-11-10" },
  totalObservations: 2,
  comptages: { 1: { ...zero, declaration: 1 }, 2: { ...zero, fait_observe: 1 }, 3: zero },
  supports: ["Entretien", "Site web"],
  niveaux: {
    1: { criteres: [{ libelle: "Responsable désigné", observations: [{ id: "o1", date: "2026-10-28", support: "Entretien", nature: "declaration", constat: "Personne n’est chargé du site.", figures: [] }] }], autres: [], nonObserves: ["Charte graphique"] },
    2: { criteres: [{ libelle: "Fraîcheur", observations: [{ id: "o2", date: "2026-11-10", support: "Site web", nature: "fait_observe", constat: "Dernière actualité le 10 août.", figures: [1] }] }], autres: [], nonObserves: [] },
    3: { criteres: [], autres: [], nonObserves: ["Satisfaction des étudiants"] },
  },
  recommandations: {
    seul: [{ intitule: "Publier un calendrier", description: "Chaque lundi.", effet: "fort", effort: "faible", constats: [{ niveau: 2, date: "2026-11-10" }] }],
    direction: [{ intitule: "Nommer un responsable", description: "", effet: "fort", effort: "moyen", constats: [{ niveau: 1, date: "2026-10-28" }] }],
  },
  plan: [{ recommandation: "Publier un calendrier", intitule: "Rédiger le calendrier", responsable: "Chargée de communication", echeance: "2027-01-15", indicateur: "Une publication par semaine" }],
  figures: [{ numero: 1, observationId: "o2", captureId: "p1", chemin: "x.png", legende: "Page d’accueil", capture_le: "2026-11-10", support: "Site web", niveau: 2 }],
  ...extra,
});

const texte = async (pdf: Buffer) => (await extractText(new Uint8Array(pdf), { mergePages: true })).text.replace(/\s+/g, " ");

describe("rendreRapportPdf", () => {
  it("aperçu complet : un PDF avec filigrane, titre, « Non observé » et figure", async () => {
    const pdf = await rendreRapportPdf(modele(), { projet: true, version: null, genereLe: "2026-12-15", images: new Map([["p1", { data: PNG, format: "png" }]]) }, t);
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
    expect(pdf.length).toBeGreaterThan(5000);
    const contenu = await texte(pdf);
    for (const attendu of ["SIKOLO Agence Conseil · Confidentiel", "page 2 / ", "Document confidentiel, destiné à Institut de test", "PROJET", "Rapport d’audit de communication numérique", "Non observé", "Figure 1", "Institut de test", "Chargée de communication", "Fait observé"]) {
      expect(contenu, attendu).toContain(attendu);
    }
    expect(contenu).not.toContain("À faire");
  }, 60_000);

  it("version finale minimale : sans figure, contexte ni conclusion ; pas de filigrane ; « Version 1 »", async () => {
    const minimal = modele({ redaction: { contexte: "", synthese: "Courte synthèse.", conclusion: "" }, figures: [], niveaux: { ...modele().niveaux, 2: { criteres: [], autres: [], nonObserves: [] } } });
    const contenu = await texte(await rendreRapportPdf(minimal, { projet: false, version: 1, genereLe: "2026-12-15", images: new Map() }, t));
    expect(contenu).toContain("Version 1");
    expect(contenu).not.toContain("PROJET");
    expect(contenu).not.toContain("Annexes");
    expect(contenu).not.toContain("Contexte et mandat");
  }, 60_000);

  it("une recommandation de 4000 caractères est rendue en entier (passage à la page suivante, pas de troncature)", async () => {
    const m = modele();
    m.recommandations.seul[0].description = `${"Une description très détaillée de la recommandation. ".repeat(80).slice(0, 3980)} FIN-DESCRIPTION`;
    const contenu = await texte(await rendreRapportPdf(m, { projet: false, version: 1, genereLe: "2026-12-15", images: new Map() }, t));
    expect(contenu).toContain("FIN-DESCRIPTION");
  }, 60_000);

  it("un constat de 4000 caractères passe à la page suivante sans erreur", async () => {
    const long = modele();
    long.niveaux[1].criteres[0].observations[0].constat = "Un constat très détaillé. ".repeat(160).slice(0, 4000);
    const pdf = await rendreRapportPdf(long, { projet: true, version: null, genereLe: "2026-12-15", images: new Map() }, t);
    expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
  }, 60_000);

  it("des lignes du plan aux champs de longueur maximale sont rendues en entier", async () => {
    const m = modele();
    const champ = (n: number, i: number, nom: string) => `${`${nom} ${i} détaillé `.repeat(40).slice(0, n - 12)} FIN-${nom}-${String(i).padStart(2, "0")}`;
    m.plan = Array.from({ length: 12 }, (_, i) => ({
      recommandation: "Publier un calendrier",
      intitule: champ(300, i, "INT"),
      responsable: champ(200, i, "RES"),
      echeance: "2027-01-15",
      indicateur: champ(500, i, "IND"),
    }));
    const contenu = (await texte(await rendreRapportPdf(m, { projet: false, version: 1, genereLe: "2026-12-15", images: new Map() }, t))).replace(/\s+/g, "");
    for (let i = 0; i < 12; i++) for (const nom of ["INT", "RES", "IND"]) expect(contenu).toContain(`FIN-${nom}-${String(i).padStart(2, "0")}`);
  }, 120_000);
});
