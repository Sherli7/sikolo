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

describe("institutions et contacts", () => {
  it("refuse un site web en http et accepte https ou vide", async () => {
    const { schemaInstitution } = await import("@/lib/validation/espace");
    const base = { nom: "Université Test", type: "universite", pays: "Cameroun" };
    expect(validerFormulaire(schemaInstitution, { ...base, site_web: "http://exemple.org" })).toEqual({ succes: false, erreurs: { site_web: "site_web" } });
    expect(validerFormulaire(schemaInstitution, { ...base, site_web: "https://exemple.org" }).succes).toBe(true);
    expect(validerFormulaire(schemaInstitution, { ...base, site_web: "" }).succes).toBe(true);
  });
  it("un contact sans e-mail est permis ; la case décideur devient un booléen", async () => {
    const { schemaContact } = await import("@/lib/validation/espace");
    const r = validerFormulaire(schemaContact, { nom: "Recteur Test", email: "", est_decideur: "on" });
    expect(r).toMatchObject({ succes: true, donnees: { est_decideur: true, email: "" } });
    expect(validerFormulaire(schemaContact, { nom: "Recteur Test", email: "pas-un-email" }).succes).toBe(false);
  });
});

describe("missions", () => {
  it("un abandon exige un motif ; une mission terminée non", async () => {
    const { schemaCloture } = await import("@/lib/validation/espace");
    expect(validerFormulaire(schemaCloture, { etat: "abandonnee", motif: "  " })).toEqual({ succes: false, erreurs: { motif: "motif" } });
    expect(validerFormulaire(schemaCloture, { etat: "abandonnee", motif: "Budget gelé." }).succes).toBe(true);
    expect(validerFormulaire(schemaCloture, { etat: "terminee" }).succes).toBe(true);
  });
  it("la fin d'une mission ne précède pas son début", async () => {
    const { schemaDates } = await import("@/lib/validation/espace");
    expect(validerFormulaire(schemaDates, { date_debut: "2027-02-01", date_fin: "2027-01-31" })).toEqual({ succes: false, erreurs: { date_fin: "date_fin" } });
    expect(validerFormulaire(schemaDates, { date_debut: "2027-02-01", date_fin: "" }).succes).toBe(true);
  });
  it("conversion : nouvelle institution sans nom refusée, institution existante exigée si choisie", async () => {
    const { schemaConversion } = await import("@/lib/validation/espace");
    const base = { titre: "Audit", nouvelle_type: "universite" };
    expect(validerFormulaire(schemaConversion, { ...base, institution_mode: "nouvelle", nouvelle_nom: "" })).toEqual({ succes: false, erreurs: { nouvelle_nom: "nouvelle_nom" } });
    expect(validerFormulaire(schemaConversion, { ...base, institution_mode: "existante" })).toEqual({ succes: false, erreurs: { institution_id: "institution_id" } });
    expect(validerFormulaire(schemaConversion, { ...base, institution_mode: "nouvelle", nouvelle_nom: "Université Test", ajouter_contact: "on" })).toMatchObject({
      succes: true,
      donnees: { ajouter_contact: true, formule: "" },
    });
  });
});

describe("paramètres", () => {
  it("un réseau en http est refusé ; une adresse vide est permise", async () => {
    const { schemaReseau } = await import("@/lib/validation/espace");
    expect(validerFormulaire(schemaReseau, { plateforme: "LinkedIn", url: "http://exemple.org" })).toEqual({ succes: false, erreurs: { url: "url" } });
    expect(validerFormulaire(schemaReseau, { plateforme: "LinkedIn", url: "" })).toMatchObject({ succes: true, donnees: { actif: false, ordre: 0 } });
  });
  it("un tarif accepte « 250 000 » et refuse un minimum au-dessus du maximum", async () => {
    const { schemaTarif } = await import("@/lib/validation/espace");
    expect(validerFormulaire(schemaTarif, { montant_min: "250 000", montant_max: "300 000", unite: "forfait" })).toMatchObject({
      succes: true,
      donnees: { montant_min: 250000, montant_max: 300000 },
    });
    expect(validerFormulaire(schemaTarif, { montant_min: "500000", montant_max: "300000", unite: "forfait" })).toEqual({
      succes: false,
      erreurs: { montant_max: "montant_max" },
    });
    expect(validerFormulaire(schemaTarif, { montant_min: "", montant_max: "", unite: "forfait", note: "Sur devis" }).succes).toBe(true);
  });
});

describe("corrections de la relecture finale", () => {
  it("un lien mailto n'est proposé que pour une adresse simple", async () => {
    const { lienMailto } = await import("@/lib/espace/format");
    expect(lienMailto("contact@univ.cm")).toBe("mailto:contact@univ.cm");
    expect(lienMailto("contact@univ.cm?bcc=x%40evil.org")).toBeNull();
    expect(lienMailto("a@b.cm&cc=c@d.cm")).toBeNull();
    expect(lienMailto("")).toBeNull();
  });

  it("le résumé d'erreurs ne s'affiche pas vide", async () => {
    const { contenuDuResume } = await import("@/lib/espace/etat");
    expect(contenuDuResume({ statut: "erreur", message: "mission_close" }, [], undefined)).toBe("rien");
    expect(contenuDuResume({ statut: "erreur", message: "serveur" }, [], "L’opération n’a pas abouti.")).toBe("message");
    expect(contenuDuResume({ statut: "erreur", erreurs: { titre: "titre" } }, ["titre"], undefined)).toBe("champs");
    expect(contenuDuResume({ statut: "succes" }, [], "x")).toBe("rien");
  });

  it("un tarif accepte un ordre d'affichage", async () => {
    const { schemaTarif } = await import("@/lib/validation/espace");
    expect(validerFormulaire(schemaTarif, { montant_min: "", montant_max: "", unite: "forfait", ordre: "3", note: "Sur devis" })).toMatchObject({
      succes: true,
      donnees: { ordre: 3 },
    });
  });

  it("un blocage Auth qui échoue n'est jamais annoncé comme réussi : le profil est remis comme avant", async () => {
    const { changerActivation } = await import("@/lib/espace/comptes");
    const appels: string[] = [];
    const profils = { modifier: async (actif: boolean) => { appels.push(`profil:${actif}`); return { ok: true as const }; } };
    const auth = { bloquer: async (bloque: boolean) => { appels.push(`auth:${bloque}`); return { ok: false as const }; } };
    expect(await changerActivation({ actif: false, profils, auth })).toEqual({ ok: false, erreur: "serveur" });
    expect(appels).toEqual(["profil:false", "auth:true", "profil:true"]);
  });

  it("un refus de la base (soi-même, dernier admin) arrête tout avant le blocage Auth", async () => {
    const { changerActivation } = await import("@/lib/espace/comptes");
    const appels: string[] = [];
    const profils = { modifier: async () => { appels.push("profil"); return { ok: false as const, erreur: "soi_meme" as const }; } };
    const auth = { bloquer: async () => { appels.push("auth"); return { ok: true as const }; } };
    expect(await changerActivation({ actif: false, profils, auth })).toEqual({ ok: false, erreur: "soi_meme" });
    expect(appels).toEqual(["profil"]);
  });
});
