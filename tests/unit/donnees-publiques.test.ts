import { describe, expect, it } from "vitest";
import {
  formaterMontant,
  getParametresPublics,
  getReseauxSociaux,
  getTarifsPublics,
  type LecteurPublic,
} from "@/lib/donnees-publiques";

function lecteur(resultats: Partial<Record<"parametres" | "reseaux" | "tarifs", { data: unknown; error: unknown }>>): LecteurPublic {
  const echec = { data: null, error: { message: "injoignable" } };
  return {
    parametres: async () => resultats.parametres ?? echec,
    reseaux: async () => resultats.reseaux ?? echec,
    tarifs: async () => resultats.tarifs ?? echec,
  } as LecteurPublic;
}

describe("getParametresPublics", () => {
  it("renvoie des coordonnées vides et masque les tarifs si la base est injoignable", async () => {
    expect(await getParametresPublics(lecteur({}))).toEqual({
      email: null,
      telephone: null,
      adresse: null,
      afficherTarifs: false,
    });
  });

  it("convertit les champs vides en null", async () => {
    const r = await getParametresPublics(
      lecteur({
        parametres: {
          data: { email_contact: "  ", telephone: "+237 6 00", adresse: "", afficher_tarifs: true },
          error: null,
        },
      }),
    );
    expect(r).toEqual({ email: null, telephone: "+237 6 00", adresse: null, afficherTarifs: true });
  });
});

describe("getReseauxSociaux", () => {
  it("renvoie une liste vide si la base est injoignable", async () => {
    expect(await getReseauxSociaux(lecteur({}))).toEqual([]);
  });

  it("écarte les réseaux sans URL https", async () => {
    const r = await getReseauxSociaux(
      lecteur({
        reseaux: {
          data: [
            { plateforme: "LinkedIn", url: "https://linkedin.com/company/x" },
            { plateforme: "Facebook", url: "" },
            { plateforme: "Piège", url: "javascript:alert(1)" },
          ],
          error: null,
        },
      }),
    );
    expect(r).toEqual([{ plateforme: "LinkedIn", url: "https://linkedin.com/company/x" }]);
  });
});

describe("getTarifsPublics", () => {
  it("renvoie une liste vide si la base est injoignable", async () => {
    expect(await getTarifsPublics(lecteur({}))).toEqual([]);
  });

  it("convertit les lignes de la base", async () => {
    const r = await getTarifsPublics(
      lecteur({
        tarifs: {
          data: [{ formule: "diagnostic", montant_min: 250000, montant_max: 250000, unite: "forfait", note: null }],
          error: null,
        },
      }),
    );
    expect(r).toEqual([{ formule: "diagnostic", min: 250000, max: 250000, unite: "forfait", note: null }]);
  });
});

describe("formaterMontant", () => {
  const unites = { forfait: "", jour: "par jour", session: "par session", mois: "par mois" };
  const base = { formule: "diagnostic" as const, note: null };

  it("formate un montant unique", () => {
    expect(formaterMontant({ ...base, min: 250000, max: 250000, unite: "forfait" }, unites, "Sur devis")).toBe(
      "250 000 FCFA",
    );
  });

  it("formate une fourchette", () => {
    expect(formaterMontant({ ...base, min: 550000, max: 750000, unite: "forfait" }, unites, "Sur devis")).toBe(
      "550 000 – 750 000 FCFA",
    );
  });

  it("ajoute l'unité", () => {
    expect(formaterMontant({ ...base, min: 200000, max: 500000, unite: "mois" }, unites, "Sur devis")).toBe(
      "200 000 – 500 000 FCFA par mois",
    );
  });

  it("affiche « Sur devis » sans montant", () => {
    expect(formaterMontant({ ...base, min: null, max: null, unite: "forfait" }, unites, "Sur devis")).toBe("Sur devis");
  });
});
