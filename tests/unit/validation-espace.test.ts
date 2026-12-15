import { describe, expect, it } from "vitest";
import { schemaConnexion, schemaInvitation, schemaNouveauMotDePasse, validerFormulaire } from "@/lib/validation/espace";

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

describe("schemaInvitation", () => {
  const INST = "6f1c2b9e-2a43-4c1e-9b7a-1f0d3e5a7c21";
  const base = { nom: "Directrice X", email: "x@exemple.org" };

  it("accepte un compte client avec son institution", () => {
    const r = validerFormulaire(schemaInvitation, { ...base, role: "client", institution_id: INST });
    expect(r.succes && r.donnees).toEqual({ ...base, role: "client", institution_id: INST });
  });

  it("exige une institution valide pour un compte client", () => {
    for (const institution_id of [undefined, "", "pas-un-uuid"]) {
      const r = validerFormulaire(schemaInvitation, { ...base, role: "client", institution_id });
      expect(r.succes).toBe(false);
      if (!r.succes) expect(r.erreurs).toEqual({ institution_id: "institution_id" });
    }
  });

  it("ignore l'institution pour un membre de l'équipe", () => {
    const r = validerFormulaire(schemaInvitation, { ...base, role: "consultant", institution_id: INST });
    expect(r.succes && r.donnees).toEqual({ ...base, role: "consultant" });
  });
});
