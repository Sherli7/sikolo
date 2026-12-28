import { describe, expect, it } from "vitest";
import { avecPostgresLocal, clientAnonyme, DEMANDE_VALIDE } from "./client";

const anon = clientAnonyme();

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
  it("le public ne dépose rien directement : le formulaire passe par le serveur, qui limite les envois", async () => {
    const { error } = await anon.from("demandes").insert(DEMANDE_VALIDE);
    expect(error).not.toBeNull();
  });

  it("le public ne peut pas relire les demandes", async () => {
    const { data, error } = await anon.from("demandes").select("*");
    expect(error !== null || (data ?? []).length === 0).toBe(true);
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
