import { describe, expect, it } from "vitest";
import { schemaConnexion, schemaNouveauMotDePasse, validerFormulaire } from "@/lib/validation/espace";

describe("schemaConnexion", () => {
  it("refuse une adresse e-mail invalide", () => {
    const r = validerFormulaire(schemaConnexion, { email: "pas-une-adresse", motDePasse: "x" });
    expect(r.succes).toBe(false);
    if (!r.succes) expect(r.erreurs.email).toBe("email");
  });

  it("refuse un mot de passe vide", () => {
    const r = validerFormulaire(schemaConnexion, { email: "a@exemple.org", motDePasse: "" });
    expect(r.succes).toBe(false);
    if (!r.succes) expect(r.erreurs.motDePasse).toBe("motDePasse");
  });

  it("accepte des identifiants bien formés, adresse sans espaces", () => {
    const r = validerFormulaire(schemaConnexion, { email: "  a@exemple.org ", motDePasse: "secret" });
    expect(r).toEqual({ succes: true, donnees: { email: "a@exemple.org", motDePasse: "secret" } });
  });
});

describe("schemaNouveauMotDePasse", () => {
  it("refuse moins de 10 caractères", () => {
    const r = validerFormulaire(schemaNouveauMotDePasse, { motDePasse: "123456789", confirmation: "123456789" });
    expect(r.succes).toBe(false);
    if (!r.succes) expect(r.erreurs.motDePasse).toBe("motDePasse");
  });

  it("refuse une confirmation différente", () => {
    const r = validerFormulaire(schemaNouveauMotDePasse, { motDePasse: "unbonmotdepasse", confirmation: "unautremotdepasse" });
    expect(r.succes).toBe(false);
    if (!r.succes) expect(r.erreurs.confirmation).toBe("confirmation");
  });

  it("accepte 10 caractères confirmés", () => {
    const r = validerFormulaire(schemaNouveauMotDePasse, { motDePasse: "1234567890", confirmation: "1234567890" });
    expect(r.succes).toBe(true);
  });
});
