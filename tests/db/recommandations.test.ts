import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { clientAnonyme } from "./client";
import { creerMembre, supprimerMembresDeTest, type MembreDeTest } from "./comptes";
import { creerMissionDeTest, supprimerDonneesDeTest } from "./fabriques";

const aujourdhui = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala" }).format(new Date());

describe("audit : recommandations", () => {
  let admin: MembreDeTest;
  let a: MembreDeTest;
  let b: MembreDeTest;
  let m1: string;
  let m2: string;
  let o1: string;
  let o2: string;
  let o3: string;

  const observer = async (mission: string, niveau: number) => {
    const r = await a.client
      .from("observations")
      .insert({ mission_id: mission, niveau, observe_le: aujourdhui(), nature: "fait_observe", support: "Site web", constat: "Constat de test." })
      .select("id")
      .single();
    expect(r.error).toBeNull();
    return r.data!.id as string;
  };

  const enregistrer = (qui: MembreDeTest, extra: Record<string, unknown> = {}) =>
    qui.client.rpc("enregistrer_recommandation", {
      p_id: null,
      p_mission: m1,
      p_intitule: "Rédiger un plan de publication secret",
      p_description: "Partir du calendrier universitaire.",
      p_effet: "fort",
      p_effort: "moyen",
      p_depend: false,
      p_observations: [] as string[],
      ...extra,
    });

  const liens = async (qui: MembreDeTest, recommandation: string) =>
    ((await qui.client.from("recommandation_observations").select("observation_id").eq("recommandation_id", recommandation)).data ?? [])
      .map((l) => l.observation_id as string)
      .sort();

  beforeAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
    admin = await creerMembre({ role: "admin" });
    a = await creerMembre({ role: "consultant", nom: "Consultant A" });
    b = await creerMembre({ role: "consultant", nom: "Consultant B" });
    m1 = (await creerMissionDeTest({ consultant: a.id })).mission;
    m2 = (await creerMissionDeTest({ consultant: a.id })).mission;
    o1 = await observer(m1, 1);
    o2 = await observer(m1, 2);
    o3 = await observer(m2, 2);
  });

  afterAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
  });

  it("A crée une recommandation liée à o1 et o2 ; lit les liens ; la modifie en ne gardant que o2", async () => {
    const r = await enregistrer(a, { p_observations: [o1, o2] });
    expect(r.error).toBeNull();
    const id = r.data as string;
    expect(await liens(a, id)).toEqual([o1, o2].sort());
    const maj = await enregistrer(a, { p_id: id, p_mission: null, p_intitule: "Plan de publication annuel", p_effort: "faible", p_observations: [o2] });
    expect(maj.error).toBeNull();
    expect(maj.data).toBe(id);
    expect(await liens(a, id)).toEqual([o2]);
    const { data } = await a.client.from("recommandations").select("intitule, effort, mission_id").eq("id", id).single();
    expect(data).toEqual({ intitule: "Plan de publication annuel", effort: "faible", mission_id: m1 });
  });

  it("observation d'une autre mission (o3) : refus mission_differente et rien n'est enregistré", async () => {
    const avant = (await a.client.from("recommandations").select("id").eq("mission_id", m1)).data!.length;
    const r = await enregistrer(a, { p_intitule: "Lien interdit", p_observations: [o1, o3] });
    expect(r.error?.message).toContain("mission_differente");
    expect((await a.client.from("recommandations").select("id").eq("mission_id", m1)).data).toHaveLength(avant);

    const id = (await enregistrer(a, { p_observations: [o1] })).data as string;
    const maj = await enregistrer(a, { p_id: id, p_intitule: "Modifiée ?", p_observations: [o3] });
    expect(maj.error?.message).toContain("mission_differente");
    expect(await liens(a, id)).toEqual([o1]);
    expect((await a.client.from("recommandations").select("intitule").eq("id", id).single()).data?.intitule).not.toBe("Modifiée ?");
  });

  it("B ne voit ni les recommandations ni les liens de A ; anonyme ne voit rien ; B ne modifie pas", async () => {
    const id = (await enregistrer(a, { p_observations: [o1] })).data as string;
    expect((await b.client.from("recommandations").select("id").eq("id", id)).data ?? []).toHaveLength(0);
    expect(await liens(b, id)).toEqual([]);
    expect((await enregistrer(b)).error).not.toBeNull();
    expect((await enregistrer(b, { p_id: id, p_observations: [] })).error?.message).toContain("introuvable");
    expect(await liens(a, id)).toEqual([o1]);
    expect((await b.client.from("recommandation_observations").insert({ recommandation_id: id, observation_id: o2 })).error).not.toBeNull();
    const anonyme = clientAnonyme();
    expect((await anonyme.from("recommandations").select("id")).data ?? []).toHaveLength(0);
    expect((await anonyme.from("recommandation_observations").select("recommandation_id")).data ?? []).toHaveLength(0);
    expect((await admin.client.from("recommandations").select("id").eq("id", id)).data).toHaveLength(1);
  });

  it("effet ou effort inconnu : refus", async () => {
    expect((await enregistrer(a, { p_effet: "enorme" })).error).not.toBeNull();
    expect((await enregistrer(a, { p_effort: "nul" })).error).not.toBeNull();
  });

  it("mission close : création, modification, suppression et liens refusés avec mission_close, même pour l'admin ; lecture permise", async () => {
    const { mission: m } = await creerMissionDeTest({ consultant: a.id });
    const o = await observer(m, 3);
    const id = (await enregistrer(a, { p_mission: m, p_observations: [o] })).data as string;
    await admin.client.from("missions").update({ etat: "terminee" }).eq("id", m);
    for (const qui of [a, admin]) {
      expect((await enregistrer(qui, { p_mission: m })).error?.message).toContain("mission_close");
      expect((await enregistrer(qui, { p_id: id, p_observations: [] })).error?.message).toContain("mission_close");
      expect((await qui.client.from("recommandations").delete().eq("id", id)).error?.message).toContain("mission_close");
      expect((await qui.client.from("recommandation_observations").delete().eq("recommandation_id", id)).error?.message).toContain("mission_close");
      expect((await qui.client.from("recommandations").select("id").eq("id", id)).data).toHaveLength(1);
    }
    expect(await liens(a, id)).toEqual([o]);
  });

  it("observation supprimée entre-temps : refus observation_introuvable, rien n'est modifié", async () => {
    const o = await observer(m1, 2);
    const id = (await enregistrer(a, { p_observations: [o2] })).data as string;
    await a.client.from("observations").delete().eq("id", o);
    const r = await enregistrer(a, { p_id: id, p_intitule: "Avec une observation disparue", p_observations: [o2, o] });
    expect(r.error?.message).toContain("observation_introuvable");
    expect(await liens(a, id)).toEqual([o2]);
  });

  it("supprimer o1 retire le lien, la recommandation reste", async () => {
    const o = await observer(m1, 1);
    const id = (await enregistrer(a, { p_observations: [o, o2] })).data as string;
    expect((await a.client.from("observations").delete().eq("id", o).select("id")).data).toHaveLength(1);
    expect(await liens(a, id)).toEqual([o2]);
    expect((await a.client.from("recommandations").select("id").eq("id", id)).data).toHaveLength(1);
  });

  it("journal : creation, modification, suppression en portée mission, details = {}, sans l'intitulé", async () => {
    const id = (await enregistrer(a)).data as string;
    await enregistrer(a, { p_id: id, p_effort: "fort" });
    expect((await a.client.from("recommandations").delete().eq("id", id).select("id")).data).toHaveLength(1);
    const { data } = await a.client.from("journal_activite").select("action, details, portee, portee_id").eq("entite", "recommandation").eq("entite_id", id).order("id");
    expect(data?.map((l) => l.action)).toEqual(["creation", "modification", "suppression"]);
    for (const l of data!) {
      expect(l).toMatchObject({ portee: "mission", portee_id: m1, details: {} });
      expect(JSON.stringify(l)).not.toContain("secret");
    }
  });
});
