import { afterEach, describe, expect, it, vi } from "vitest";
import fr from "../../messages/fr.json";
import { aujourdhuiADouala } from "@/lib/audit/constantes";
import { regrouperParNiveau, type Critere, type ObservationListee } from "@/lib/audit/grille";
import { reduction, typeImage } from "@/lib/audit/image";
import { schemaCapture, schemaObservation } from "@/lib/audit/validation";
import { validerFormulaire } from "@/lib/validation/espace";

const UUID = "3f2b1c9e-8a4d-4e6f-9b1a-2c3d4e5f6a7b";

describe("aujourdhuiADouala", () => {
  it("passe au lendemain à 23 h 30 UTC (minuit et demi à Douala)", () => {
    expect(aujourdhuiADouala(new Date("2026-12-14T23:30:00Z"))).toBe("2026-12-15");
  });
  it("reste au jour même à 22 h 59 UTC", () => {
    expect(aujourdhuiADouala(new Date("2026-12-14T22:59:00Z"))).toBe("2026-12-14");
  });
});

describe("schemaObservation", () => {
  const valide = { niveau: "2", critere_id: "", observe_le: "2026-12-01", nature: "fait_observe", support: "Facebook", constat: "Dernière publication le 10 août." };
  const erreurs = (extra: Record<string, string>) => {
    const r = validerFormulaire(schemaObservation, { ...valide, ...extra });
    return r.succes ? {} : r.erreurs;
  };

  it("accepte une observation hors grille (critere_id vide)", () => {
    const r = validerFormulaire(schemaObservation, valide);
    expect(r.succes).toBe(true);
    if (r.succes) expect(r.donnees).toMatchObject({ niveau: 2, critere_id: null });
  });
  it("accepte un critère uuid", () => {
    const r = validerFormulaire(schemaObservation, { ...valide, critere_id: UUID });
    expect(r.succes && r.donnees.critere_id).toBe(UUID);
  });
  it("refuse un constat vide ou de 4001 caractères", () => {
    expect(erreurs({ constat: "   " }).constat).toBe("constat");
    expect(erreurs({ constat: "x".repeat(4001) }).constat).toBe("constat");
  });
  it("refuse un support vide, une nature inconnue, un niveau 4", () => {
    expect(erreurs({ support: "" }).support).toBe("support");
    expect(erreurs({ nature: "rumeur" }).nature).toBe("nature");
    expect(erreurs({ niveau: "4" }).niveau).toBe("niveau");
  });
  describe("à 23 h 30 UTC (déjà le lendemain à Douala)", () => {
    afterEach(() => vi.useRealTimers());
    it("accepte la date du jour à Douala et refuse le jour suivant", () => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date("2026-12-15T23:30:00Z"));
      expect(erreurs({ observe_le: "2026-12-16" }).observe_le).toBeUndefined();
      expect(erreurs({ observe_le: "2026-12-17" }).observe_le).toBe("observe_le");
    });
  });
  it("les supports proposés sont dans les traductions, « Site web » en premier", () => {
    expect(fr.espace.audit.supports).toHaveLength(11);
    expect(fr.espace.audit.supports[0]).toBe("Site web");
  });
  it("refuse une date de demain à Douala", () => {
    const demain = aujourdhuiADouala(new Date(Date.now() + 86_400_000));
    expect(erreurs({ observe_le: demain }).observe_le).toBe("observe_le");
    expect(erreurs({ observe_le: "pas-une-date" }).observe_le).toBe("observe_le");
  });
});

describe("schemaCapture", () => {
  it("accepte une légende vide et refuse 301 caractères", () => {
    expect(validerFormulaire(schemaCapture, { legende: "", capture_le: "2026-12-01" }).succes).toBe(true);
    const r = validerFormulaire(schemaCapture, { legende: "x".repeat(301), capture_le: "2026-12-01" });
    expect(r.succes ? null : r.erreurs.legende).toBe("legende");
  });
});

describe("typeImage", () => {
  const octets = (...n: number[]) => new Uint8Array([...n, 0, 0, 0, 0, 0, 0, 0, 0]);
  it("reconnaît PNG et JPEG par leur signature", () => {
    expect(typeImage(octets(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))).toBe("png");
    expect(typeImage(octets(0xff, 0xd8, 0xff, 0xe0))).toBe("jpg");
  });
  it("refuse GIF, WebP, texte et fichier trop court", () => {
    expect(typeImage(new TextEncoder().encode("GIF89a........"))).toBeNull();
    expect(typeImage(new TextEncoder().encode("RIFF....WEBPVP8 "))).toBeNull();
    expect(typeImage(new TextEncoder().encode("ceci n'est pas une image"))).toBeNull();
    expect(typeImage(new Uint8Array([0x89, 0x50, 0x4e]))).toBeNull();
  });
});

describe("reduction", () => {
  it("ramène à 1 600 px de large et réencode", () => {
    expect(reduction(3200, 1800, 500_000)).toEqual({ largeur: 1600, hauteur: 900, reencoder: true });
  });
  it("réencode un fichier de plus de 1 Mo sans le redimensionner", () => {
    expect(reduction(1200, 800, 2_000_000)).toEqual({ largeur: 1200, hauteur: 800, reencoder: true });
  });
  it("laisse intacte une petite image", () => {
    expect(reduction(1200, 800, 300_000)).toEqual({ largeur: 1200, hauteur: 800, reencoder: false });
  });
});

describe("regrouperParNiveau", () => {
  const critere = (id: string, niveau: 1 | 2 | 3, ordre: number, actif = true): Critere => ({ id, niveau, code: `n${niveau}_${id}`, libelle: id, aide: "", ordre, actif });
  const obs = (id: string, niveau: 1 | 2 | 3, critere_id: string | null, observe_le: string, created_at = "2026-12-01T10:00:00Z"): ObservationListee => ({
    id, niveau, critere_id, observe_le, nature: "fait_observe", support: "Site web", constat: id, created_at, pieces: [],
  });

  it("trie critères et observations, écarte les inactifs vides, garde les inactifs utilisés, isole le hors grille", () => {
    const criteres = [critere("b", 1, 2), critere("a", 1, 1), critere("vieux", 1, 3, false), critere("utilise", 2, 1, false)];
    const observations = [
      obs("o1", 1, "a", "2026-11-01"),
      obs("o2", 1, "a", "2026-12-01", "2026-12-01T08:00:00Z"),
      obs("o3", 1, "a", "2026-12-01", "2026-12-01T09:00:00Z"),
      obs("o4", 2, "utilise", "2026-12-02"),
      obs("o5", 3, null, "2026-12-03"),
    ];
    const g = regrouperParNiveau(criteres, observations);
    expect(g[1].criteres.map((c) => c.critere.id)).toEqual(["a", "b"]);
    expect(g[1].criteres[0].observations.map((o) => o.id)).toEqual(["o3", "o2", "o1"]);
    expect(g[2].criteres.map((c) => c.critere.id)).toEqual(["utilise"]);
    expect(g[3].criteres).toEqual([]);
    expect(g[3].horsGrille.map((o) => o.id)).toEqual(["o5"]);
    expect(g[1].horsGrille).toEqual([]);
  });
});
