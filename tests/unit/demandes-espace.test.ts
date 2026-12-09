import { describe, expect, it } from "vitest";
import { estAPurger, transitionsPermises } from "@/lib/espace/demandes";

describe("transitionsPermises", () => {
  it("une demande nouvelle passe en qualification ou sans suite", () => {
    expect(transitionsPermises("nouvelle")).toEqual(["en_qualification", "sans_suite"]);
  });
  it("une demande en qualification peut être classée sans suite", () => {
    expect(transitionsPermises("en_qualification")).toEqual(["sans_suite"]);
  });
  it("une demande sans suite peut être rouverte", () => {
    expect(transitionsPermises("sans_suite")).toEqual(["en_qualification"]);
  });
  it("une demande convertie ne change plus", () => {
    expect(transitionsPermises("convertie")).toEqual([]);
  });
});

describe("estAPurger", () => {
  const maintenant = new Date("2026-12-09T10:00:00Z");
  it("vrai pour une demande sans suite depuis 12 mois et 1 jour", () => {
    expect(estAPurger({ statut: "sans_suite", statutLe: new Date("2025-12-08T10:00:00Z") }, maintenant)).toBe(true);
  });
  it("faux pour une demande sans suite depuis 11 mois et 30 jours", () => {
    expect(estAPurger({ statut: "sans_suite", statutLe: new Date("2026-01-10T10:00:00Z") }, maintenant)).toBe(false);
  });
  it("faux pour une demande ancienne mais encore en qualification", () => {
    expect(estAPurger({ statut: "en_qualification", statutLe: new Date("2020-01-01T00:00:00Z") }, maintenant)).toBe(false);
  });
});
