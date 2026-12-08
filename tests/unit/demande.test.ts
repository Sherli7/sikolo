import { describe, expect, it } from "vitest";
import { validerDemande } from "@/lib/validation/demande";

const VALIDE = {
  institution: "Institut supérieur de test",
  nom: "Personne Test",
  fonction: "Chargée de communication",
  email: "contact@exemple.org",
  telephone: "+237 6 00 00 00 00",
  besoin: "Nous voulons faire le point sur notre site et nos réseaux.",
  pole: "audit",
  consentement: "on",
};

describe("validerDemande", () => {
  it("accepte une demande complète", () => {
    const r = validerDemande(VALIDE);
    expect(r.succes).toBe(true);
    if (r.succes) expect(r.donnees).toMatchObject({ email: "contact@exemple.org", pole: "audit", consentement: true });
  });

  it("supprime les espaces autour des valeurs", () => {
    const r = validerDemande({ ...VALIDE, nom: "  Personne Test  " });
    expect(r.succes && r.donnees.nom).toBe("Personne Test");
  });

  it("signale une adresse e-mail invalide", () => {
    const r = validerDemande({ ...VALIDE, email: "pas-une-adresse" });
    expect(r.succes).toBe(false);
    if (!r.succes) expect(Object.keys(r.erreurs)).toEqual(["email"]);
  });

  it("exige le consentement", () => {
    const sansConsentement: Record<string, string> = { ...VALIDE };
    delete sansConsentement.consentement;
    const r = validerDemande(sansConsentement);
    expect(r.succes).toBe(false);
    if (!r.succes) expect(r.erreurs).toHaveProperty("consentement");
  });

  it("convertit un pôle vide en null", () => {
    const r = validerDemande({ ...VALIDE, pole: "" });
    expect(r.succes && r.donnees.pole).toBeNull();
  });

  it("refuse un pôle inconnu", () => {
    const r = validerDemande({ ...VALIDE, pole: "autre" });
    expect(r.succes).toBe(false);
    if (!r.succes) expect(r.erreurs).toHaveProperty("pole");
  });

  it("refuse un besoin de moins de 10 caractères", () => {
    const r = validerDemande({ ...VALIDE, besoin: "123456789" });
    expect(r.succes).toBe(false);
    if (!r.succes) expect(r.erreurs).toHaveProperty("besoin");
  });

  it("refuse un téléphone contenant des lettres", () => {
    const r = validerDemande({ ...VALIDE, telephone: "appelez-moi" });
    expect(r.succes).toBe(false);
    if (!r.succes) expect(r.erreurs).toHaveProperty("telephone");
  });

  it("signale tous les champs manquants d'un formulaire vide", () => {
    const r = validerDemande({});
    expect(r.succes).toBe(false);
    if (!r.succes)
      expect(Object.keys(r.erreurs).sort()).toEqual(
        ["besoin", "consentement", "email", "fonction", "institution", "nom", "telephone"].sort(),
      );
  });
});
