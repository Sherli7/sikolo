import { afterAll, describe, expect, it } from "vitest";
import { avecPostgresLocal, clientAnonyme, DEMANDE_VALIDE } from "./client";

const anon = clientAnonyme();

async function supprimerDemandesDeTest() {
  await avecPostgresLocal((pg) => pg.query("delete from public.demandes where email = $1", [DEMANDE_VALIDE.email]));
}

afterAll(supprimerDemandesDeTest);

describe("tarifs", () => {
  it("ne sont pas lisibles directement par le public", async () => {
    const { data, error } = await anon.from("tarifs").select("*");
    expect(error !== null || (data ?? []).length === 0).toBe(true);
  });

  it("ne sont pas renvoyés par tarifs_publics() tant que l'affichage est désactivé", async () => {
    const { data, error } = await anon.rpc("tarifs_publics");
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });

  it("sont renvoyés par tarifs_publics() (5 formules) quand l'affichage est activé", async () => {
    await avecPostgresLocal((pg) => pg.query("update public.parametres_site set afficher_tarifs = true where id = 1"));
    try {
      const { data, error } = await anon.rpc("tarifs_publics");
      expect(error).toBeNull();
      expect((data ?? []).map((t: { formule: string }) => t.formule)).toEqual([
        "diagnostic",
        "structuration",
        "accompagnement",
        "ia-responsable",
        "transformation",
      ]);
    } finally {
      await avecPostgresLocal((pg) => pg.query("update public.parametres_site set afficher_tarifs = false where id = 1"));
    }
  });
});

describe("demandes", () => {
  it("le public peut déposer une demande valide", async () => {
    const { error } = await anon.from("demandes").insert(DEMANDE_VALIDE);
    expect(error).toBeNull();
    const { rows } = await avecPostgresLocal((pg) =>
      pg.query("select statut from public.demandes where email = $1", [DEMANDE_VALIDE.email]),
    );
    expect(rows.at(-1)?.statut).toBe("nouvelle");
  });

  it("le public ne peut pas relire les demandes", async () => {
    const { data, error } = await anon.from("demandes").select("*");
    expect(error !== null || (data ?? []).length === 0).toBe(true);
  });

  it("le public ne peut pas fixer le statut d'une demande", async () => {
    const { error } = await anon.from("demandes").insert({ ...DEMANDE_VALIDE, statut: "convertie" });
    expect(error).not.toBeNull();
  });

  it("refuse une demande sans consentement", async () => {
    const { error } = await anon.from("demandes").insert({ ...DEMANDE_VALIDE, consentement: false });
    expect(error).not.toBeNull();
  });

  it("refuse un pôle inconnu", async () => {
    const { error } = await anon.from("demandes").insert({ ...DEMANDE_VALIDE, pole: "inconnu" });
    expect(error).not.toBeNull();
  });
});

describe("paramètres et réseaux", () => {
  it("les coordonnées sont lisibles par le public", async () => {
    const { data, error } = await anon.from("parametres_site").select("email_contact, afficher_tarifs").single();
    expect(error).toBeNull();
    expect(data?.afficher_tarifs).toBe(false);
  });

  it("seuls les réseaux actifs et renseignés sont lisibles (aucun avec les données initiales)", async () => {
    const { data, error } = await anon.from("reseaux_sociaux").select("plateforme, url");
    expect(error).toBeNull();
    expect(data).toEqual([]);
  });
});
