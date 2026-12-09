import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { avecPostgresLocal, clientAnonyme } from "./client";
import { creerMembre, supprimerMembresDeTest, type MembreDeTest } from "./comptes";

describe("paramètres, réseaux et tarifs", () => {
  let admin: MembreDeTest;
  let consultant: MembreDeTest;
  let etatInitial: { afficher_tarifs: boolean; email_contact: string };

  beforeAll(async () => {
    await supprimerMembresDeTest();
    admin = await creerMembre({ role: "admin" });
    consultant = await creerMembre({ role: "consultant" });
    etatInitial = await avecPostgresLocal(async (pg) => (await pg.query("select afficher_tarifs, email_contact from public.parametres_site where id = 1")).rows[0]);
  });

  afterAll(async () => {
    await avecPostgresLocal(async (pg) => {
      await pg.query("update public.parametres_site set afficher_tarifs = $1, email_contact = $2 where id = 1", [etatInitial.afficher_tarifs, etatInitial.email_contact]);
      await pg.query("delete from public.tarifs where prestation like 'Test prestation%'");
      await pg.query("delete from public.reseaux_sociaux where plateforme like 'Test réseau%'");
    });
    await supprimerMembresDeTest();
  });

  it("un consultant ne modifie ni les tarifs ni les paramètres", async () => {
    const tarifs = await consultant.client.from("tarifs").update({ montant_min: 1 }).eq("formule", "diagnostic").select("id");
    expect(tarifs.error !== null || (tarifs.data ?? []).length === 0).toBe(true);
    const parametres = await consultant.client.from("parametres_site").update({ email_contact: "pirate@exemple.org" }).eq("id", 1).select("id");
    expect(parametres.error !== null || (parametres.data ?? []).length === 0).toBe(true);
    const reseau = await consultant.client.from("reseaux_sociaux").insert({ plateforme: "Test réseau pirate", url: "" });
    expect(reseau.error).not.toBeNull();
  });

  it("les cinq formules ne se suppriment pas ; une prestation s'ajoute et se retire, journalisée", async () => {
    const formule = await admin.client.from("tarifs").delete().eq("formule", "diagnostic").select("id");
    expect(formule.error?.message ?? "").toContain("formule_protegee");
    const ajout = await admin.client
      .from("tarifs")
      .insert({ prestation: "Test prestation atelier", montant_min: 100000, montant_max: 150000, unite: "session" })
      .select("id")
      .single();
    expect(ajout.error).toBeNull();
    const retrait = await admin.client.from("tarifs").delete().eq("id", ajout.data!.id).select("id");
    expect(retrait.data).toHaveLength(1);
    const { data: journal } = await admin.client.from("journal_activite").select("action").eq("entite_id", ajout.data!.id).order("id");
    expect(journal?.map((l) => l.action)).toEqual(["ajout_prestation", "suppression_prestation"]);
    const lecture = await consultant.client.from("tarifs").select("id");
    expect(lecture.data ?? []).toHaveLength(0);
  });

  it("l'administration modifie un tarif, les coordonnées et les réseaux", async () => {
    const tarif = await admin.client.from("tarifs").update({ montant_max: 260000 }).eq("formule", "diagnostic").select("montant_max").single();
    expect(tarif.data?.montant_max).toBe(260000);
    await admin.client.from("tarifs").update({ montant_max: 250000 }).eq("formule", "diagnostic");
    const coordonnees = await admin.client.from("parametres_site").update({ email_contact: "contact@exemple.org" }).eq("id", 1).select("email_contact").single();
    expect(coordonnees.data?.email_contact).toBe("contact@exemple.org");
    const http = await admin.client.from("reseaux_sociaux").insert({ plateforme: "Test réseau http", url: "http://exemple.org" });
    expect(http.error).not.toBeNull();
    const reseau = await admin.client.from("reseaux_sociaux").insert({ plateforme: "Test réseau", url: "https://exemple.org" }).select("id").single();
    expect(reseau.error).toBeNull();
    const { data: journal } = await admin.client.from("journal_activite").select("action").eq("portee", "admin").order("id", { ascending: false }).limit(10);
    expect(journal?.map((l) => l.action)).toEqual(expect.arrayContaining(["modification_tarif", "modification_coordonnees", "ajout_reseau"]));
  });

  it("activer l'affichage rend les cinq formules au public", async () => {
    const anon = clientAnonyme();
    await admin.client.from("parametres_site").update({ afficher_tarifs: false }).eq("id", 1);
    expect((await anon.rpc("tarifs_publics")).data ?? []).toHaveLength(0);
    const r = await admin.client.from("parametres_site").update({ afficher_tarifs: true }).eq("id", 1).select("afficher_tarifs").single();
    expect(r.data?.afficher_tarifs).toBe(true);
    expect((await anon.rpc("tarifs_publics")).data).toHaveLength(5);
    const { data: journal } = await admin.client.from("journal_activite").select("details").eq("action", "affichage_tarifs").order("id", { ascending: false }).limit(1);
    expect(journal?.[0]?.details).toEqual({ avant: false, apres: true });
  });
});
