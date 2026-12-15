import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { avecPostgresLocal } from "./client";
import { creerMembre, supprimerMembresDeTest, type MembreDeTest } from "./comptes";
import { creerMissionDeTest, supprimerDonneesDeTest } from "./fabriques";

const PDF = new TextEncoder().encode("%PDF-1.4\n% rapport de test\n");

describe("rapports mis à disposition du client", () => {
  let a: MembreDeTest;
  let b: MembreDeTest;
  let m1: string;
  let m2: string;
  let inst1: string;

  const nouvelleVersion = async (qui: MembreDeTest, mission: string, version: number) => {
    const chemin = `missions/${mission}/${randomUUID()}.pdf`;
    expect((await qui.client.storage.from("rapports").upload(chemin, PDF, { contentType: "application/pdf", upsert: false })).error).toBeNull();
    const r = await qui.client.from("rapports").insert({ mission_id: mission, version, chemin_stockage: chemin, taille: PDF.length }).select("id").single();
    expect(r.error).toBeNull();
    return r.data!.id as string;
  };

  const journal = (mission: string) =>
    avecPostgresLocal(async (pg) =>
      (await pg.query("select action, details from public.journal_activite where portee_id = $1 and entite = 'mise_a_disposition' order by id", [mission])).rows,
    );

  beforeAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
    a = await creerMembre({ role: "consultant", nom: "Consultant A" });
    b = await creerMembre({ role: "consultant", nom: "Consultant B" });
    ({ mission: m1, institution: inst1 } = await creerMissionDeTest({ consultant: a.id }));
    m2 = (await creerMissionDeTest({ consultant: a.id })).mission;
  });

  afterAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
  });

  it("a met à disposition la version de sa mission : mission_id recopié, auteur et date forcés", async () => {
    const v = await nouvelleVersion(a, m1, 1);
    const r = await a.client.from("rapports_client").insert({ rapport_id: v, mission_id: m2 }).select("rapport_id, mission_id, mis_a_disposition_par, mis_a_disposition_le").single();
    expect(r.error).toBeNull();
    expect(r.data).toMatchObject({ rapport_id: v, mission_id: m1, mis_a_disposition_par: a.id });
    expect(Math.abs(Date.parse(r.data!.mis_a_disposition_le) - Date.now())).toBeLessThan(60_000);
    // L'auteur ne se choisit pas.
    const v2 = await nouvelleVersion(a, m1, 2);
    expect((await a.client.from("rapports_client").insert({ rapport_id: v2, mis_a_disposition_par: b.id } as never)).error).not.toBeNull();
  });

  it("deuxième mise à disposition → deja_disponible", async () => {
    const v = (await a.client.from("rapports").select("id").eq("mission_id", m1).eq("version", 1).single()).data!.id;
    const r = await a.client.from("rapports_client").insert({ rapport_id: v });
    expect(r.error?.message).toContain("deja_disponible");
  });

  it("b ne met pas à disposition ni ne lit la version de la mission de a", async () => {
    const v = (await a.client.from("rapports").select("id").eq("mission_id", m1).eq("version", 2).single()).data!.id;
    expect((await b.client.from("rapports_client").insert({ rapport_id: v })).error).not.toBeNull();
    expect((await b.client.from("rapports_client").select("rapport_id").eq("mission_id", m1)).data ?? []).toEqual([]);
  });

  it("retrait par suppression ; aucune modification possible", async () => {
    const v = (await a.client.from("rapports").select("id").eq("mission_id", m1).eq("version", 1).single()).data!.id;
    expect((await a.client.from("rapports_client").update({ mis_a_disposition_le: new Date(0).toISOString() } as never).eq("rapport_id", v)).error).not.toBeNull();
    const r = await a.client.from("rapports_client").delete().eq("rapport_id", v).select("rapport_id");
    expect(r.error).toBeNull();
    expect(r.data).toEqual([{ rapport_id: v }]);
  });

  it("mise à disposition et retrait autorisés sur une mission close", async () => {
    const v = await nouvelleVersion(a, m2, 1);
    await avecPostgresLocal((pg) => pg.query("update public.missions set etat = 'terminee' where id = $1", [m2]));
    expect((await a.client.from("rapports_client").insert({ rapport_id: v })).error).toBeNull();
    const r = await a.client.from("rapports_client").delete().eq("rapport_id", v).select("rapport_id");
    expect(r.data).toEqual([{ rapport_id: v }]);
  });

  it("journal : mise à disposition et retrait avec la version", async () => {
    expect(await journal(m1)).toEqual([
      { action: "creation", details: { version: 1 } },
      { action: "suppression", details: { version: 1 } },
    ]);
  });

  it("un compte client ne lit rien de rapports_client", async () => {
    const v = (await a.client.from("rapports").select("id").eq("mission_id", m1).eq("version", 2).single()).data!.id;
    expect((await a.client.from("rapports_client").insert({ rapport_id: v })).error).toBeNull();
    const client = await creerMembre({ role: "client", institution: inst1 });
    expect((await client.client.from("rapports_client").select("rapport_id")).data ?? []).toEqual([]);
    expect((await client.client.from("rapports_client").insert({ rapport_id: v })).error).not.toBeNull();
  });
});
