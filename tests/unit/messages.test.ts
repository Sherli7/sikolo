import { describe, expect, it } from "vitest";
import fr from "../../messages/fr.json";
import { PLANS, TYPES_SITE } from "@/lib/diagnostic/types-site";

const SLUGS_POLES = ["audit", "conseil", "accompagnement", "formation", "ia-responsable"];
const SLUGS_FORMULES = ["diagnostic", "structuration", "accompagnement", "ia-responsable", "transformation"];

function toutesLesValeurs(objet: unknown): string[] {
  if (typeof objet === "string") return [objet];
  if (Array.isArray(objet)) return objet.flatMap(toutesLesValeurs);
  if (objet && typeof objet === "object") return Object.values(objet).flatMap(toutesLesValeurs);
  return [];
}

describe("messages/fr.json", () => {
  it("chaque élément des plans par type et chaque type de site a son libellé", () => {
    const elements = fr.diagnostic.projection.elements as Record<string, string>;
    for (const plan of Object.values(PLANS)) for (const r of [...plan.offre, ...plan.ouverture]) expect(elements[r.cle], r.cle).toBeTruthy();
    const types = fr.diagnostic.page.types as Record<string, string>;
    for (const t of TYPES_SITE) expect(types[t], t).toBeTruthy();
  });

  it("le diagnostic express ne suppose plus une institution", () => {
    expect(toutesLesValeurs(fr.diagnostic).filter((v) => /institution/i.test(v))).toEqual([]);
  });

  it("le refus mission_close ne demande pas de rouvrir une mission que seul l'administration peut rouvrir", () => {
    expect(fr.espace.refus.mission_close).toBe("Cette mission est close. Seule l’administration peut la rouvrir, depuis la fiche de la mission.");
  });

  it("reprend le slogan du mémoire mot pour mot", () => {
    expect(fr.marque.slogan).toBe("Le savoir au service de la transformation");
  });

  it("reprend la signature du mémoire mot pour mot", () => {
    expect(fr.marque.signature).toBe("Conseiller aujourd’hui, valoriser demain.");
  });

  it("liste les cinq pôles dans l'ordre du mémoire", () => {
    expect(Object.keys(fr.poles.liste)).toEqual(SLUGS_POLES);
  });

  it("liste les cinq formules dans l'ordre du mémoire", () => {
    expect(Object.keys(fr.formules.liste)).toEqual(SLUGS_FORMULES);
  });

  it("ne cite ni l'Université de Bertoua, ni le programme, ni le mémoire, ni ses précautions", () => {
    const interdits = [/bertoua/i, /\bUBe\b/, /mémoire/i, /hypothèse/i, /à confirmer/i];
    for (const valeur of toutesLesValeurs(fr)) {
      for (const motif of interdits) {
        expect(valeur, `« ${valeur} » contient ${motif}`).not.toMatch(motif);
      }
    }
  });
});

describe("refus de la base", () => {
  it("chaque code de refus a son message dans espace.refus", async () => {
    const { CODES_REFUS } = await import("@/lib/espace/erreurs");
    const refus = fr.espace.refus as Record<string, string>;
    expect(CODES_REFUS.filter((c) => !refus[c])).toEqual([]);
  });
});
