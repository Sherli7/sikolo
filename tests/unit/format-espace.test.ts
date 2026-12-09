import { describe, expect, it } from "vitest";
import { estUuid, formaterDate } from "@/lib/espace/format";
import { schemaNote, validerFormulaire } from "@/lib/validation/espace";

describe("format de l'espace", () => {
  it("affiche les dates à l'heure de Douala", () => {
    // 23 h 30 UTC le 31 décembre = 0 h 30 le 1er janvier à Douala (UTC+1).
    expect(formaterDate("2026-12-31T23:30:00Z")).toBe("1 janvier 2027");
  });
  it("reconnaît un uuid et refuse le reste", () => {
    expect(estUuid("d1242b39-9127-48ea-af4f-9aec60ffb266")).toBe(true);
    expect(estUuid("abc")).toBe(false);
  });
  it("refuse une note vide ou trop longue", () => {
    expect(validerFormulaire(schemaNote, { contenu: "   " }).succes).toBe(false);
    expect(validerFormulaire(schemaNote, { contenu: "x".repeat(5001) }).succes).toBe(false);
    expect(validerFormulaire(schemaNote, { contenu: "Rappeler lundi." }).succes).toBe(true);
  });
});
