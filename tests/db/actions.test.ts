import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { clientAnonyme } from "./client";
import { creerMembre, supprimerMembresDeTest, type MembreDeTest } from "./comptes";
import { creerMissionDeTest, supprimerDonneesDeTest } from "./fabriques";

describe("audit : actions du plan", () => {
  let admin: MembreDeTest;
  let a: MembreDeTest;
  let b: MembreDeTest;
  let m1: string;
  let r1: string;

  const recommander = async (mission: string) => {
    const r = await a.client.rpc("enregistrer_recommandation", {
      p_id: null,
      p_mission: mission,
      p_intitule: "Rédiger un plan de publication",
      p_description: "",
      p_effet: "fort",
      p_effort: "moyen",
      p_depend: false,
      p_observations: [] as string[],
    });
    expect(r.error).toBeNull();
    return r.data as string;
  };

  const action = (extra: Record<string, unknown> = {}) => ({
    recommandation_id: r1,
    intitule: "Publier le calendrier secret",
    responsable: "Chargée de communication",
    echeance: "2027-01-15",
    indicateur: "Une publication par semaine",
    ...extra,
  });

  const creer = (qui: MembreDeTest, extra: Record<string, unknown> = {}) => qui.client.from("actions").insert(action(extra)).select("id, mission_id, statut").single();

  beforeAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
    admin = await creerMembre({ role: "admin" });
    a = await creerMembre({ role: "consultant", nom: "Consultant A" });
    b = await creerMembre({ role: "consultant", nom: "Consultant B" });
    m1 = (await creerMissionDeTest({ consultant: a.id })).mission;
    r1 = await recommander(m1);
  });

  afterAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
  });

  it("A crée une action : mission_id copié depuis la recommandation, statut a_faire", async () => {
    const r = await creer(a);
    expect(r.error).toBeNull();
    expect(r.data).toMatchObject({ mission_id: m1, statut: "a_faire" });
  });

  it("responsable, échéance ou indicateur manquant ⇒ refus", async () => {
    for (const champ of ["responsable", "echeance", "indicateur"]) {
      const sans: Record<string, unknown> = action();
      delete sans[champ];
      expect((await a.client.from("actions").insert(sans)).error, champ).not.toBeNull();
    }
  });

  it("statut inconnu ou intitulé d'un caractère ⇒ refus", async () => {
    expect((await creer(a, { statut: "oubliee" })).error).not.toBeNull();
    expect((await creer(a, { intitule: "x" })).error).not.toBeNull();
    expect((await creer(a, { responsable: " " })).error).not.toBeNull();
  });

  it("recommandation inexistante ⇒ introuvable", async () => {
    expect((await creer(a, { recommandation_id: "00000000-0000-4000-8000-000000000000" })).error?.message).toContain("introuvable");
  });

  it("B ne voit ni ne crée, modifie ou supprime les actions de m1 ; anonyme ne voit rien ; admin voit tout", async () => {
    const id = (await creer(a)).data!.id as string;
    expect((await b.client.from("actions").select("id").eq("id", id)).data ?? []).toHaveLength(0);
    expect((await creer(b)).error).not.toBeNull();
    expect((await b.client.from("actions").update({ statut: "faite" }).eq("id", id).select("id")).data ?? []).toHaveLength(0);
    expect((await b.client.from("actions").delete().eq("id", id).select("id")).data ?? []).toHaveLength(0);
    expect((await a.client.from("actions").select("statut").eq("id", id).single()).data?.statut).toBe("a_faire");
    expect((await clientAnonyme().from("actions").select("id")).data ?? []).toHaveLength(0);
    expect((await admin.client.from("actions").select("id").eq("id", id)).data).toHaveLength(1);
  });

  it("changer recommandation_id ou mission_id ⇒ refus", async () => {
    const id = (await creer(a)).data!.id as string;
    const autre = await recommander(m1);
    const { mission: m2 } = await creerMissionDeTest({ consultant: a.id });
    expect((await a.client.from("actions").update({ recommandation_id: autre }).eq("id", id)).error).not.toBeNull();
    expect((await a.client.from("actions").update({ mission_id: m2 }).eq("id", id)).error).not.toBeNull();
    expect((await a.client.from("actions").select("recommandation_id, mission_id").eq("id", id).single()).data).toEqual({ recommandation_id: r1, mission_id: m1 });
  });

  it("mission close : insert, update et delete refusés avec mission_close, même pour l'admin ; lecture permise", async () => {
    const { mission: m } = await creerMissionDeTest({ consultant: a.id });
    const r = await recommander(m);
    const id = (await creer(a, { recommandation_id: r })).data!.id as string;
    await admin.client.from("missions").update({ etat: "terminee" }).eq("id", m);
    for (const qui of [a, admin]) {
      expect((await creer(qui, { recommandation_id: r })).error?.message).toContain("mission_close");
      expect((await qui.client.from("actions").update({ statut: "faite" }).eq("id", id)).error?.message).toContain("mission_close");
      expect((await qui.client.from("actions").delete().eq("id", id)).error?.message).toContain("mission_close");
      expect((await qui.client.from("actions").select("id").eq("id", id)).data).toHaveLength(1);
    }
  });

  it("supprimer la recommandation supprime ses actions", async () => {
    const r = await recommander(m1);
    const id = (await creer(a, { recommandation_id: r })).data!.id as string;
    expect((await a.client.from("recommandations").delete().eq("id", r).select("id")).data).toHaveLength(1);
    expect((await admin.client.from("actions").select("id").eq("id", id)).data).toHaveLength(0);
  });

  it("journal : creation, modification, suppression en portée mission, details = {}, sans l'intitulé", async () => {
    const id = (await creer(a)).data!.id as string;
    await a.client.from("actions").update({ statut: "en_cours" }).eq("id", id);
    expect((await a.client.from("actions").delete().eq("id", id).select("id")).data).toHaveLength(1);
    const { data } = await a.client.from("journal_activite").select("action, details, portee, portee_id").eq("entite", "action").eq("entite_id", id).order("id");
    expect(data?.map((l) => l.action)).toEqual(["creation", "modification", "suppression"]);
    for (const l of data!) {
      expect(l).toMatchObject({ portee: "mission", portee_id: m1, details: {} });
      expect(JSON.stringify(l)).not.toContain("secret");
    }
  });
});
