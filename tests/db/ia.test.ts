import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { avecPostgresLocal } from "./client";
import { creerMembre, supprimerMembresDeTest, type MembreDeTest } from "./comptes";
import { creerMissionDeTest, supprimerDonneesDeTest } from "./fabriques";

describe("accord IA par mission et demande de premier jet", () => {
  let admin: MembreDeTest;
  let a: MembreDeTest;
  let b: MembreDeTest;
  let client: MembreDeTest;
  let m: string;
  let close: string;

  const journal = (mission: string, action: string) =>
    avecPostgresLocal(async (pg) =>
      (await pg.query("select details from public.journal_activite where entite_id = $1 and action = $2 order by id", [mission, action])).rows.map((r) => r.details),
    );
  const demander = (qui: MembreDeTest, mission: string, champ: string) => qui.client.rpc("demander_premier_jet", { m: mission, champ });

  beforeAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
    admin = await creerMembre({ role: "admin" });
    a = await creerMembre({ role: "consultant", nom: "Consultant A" });
    b = await creerMembre({ role: "consultant", nom: "Consultant B" });
    let institution: string;
    ({ mission: m, institution } = await creerMissionDeTest({ consultant: a.id }));
    client = await creerMembre({ role: "client", institution });
    close = (await creerMissionDeTest({ consultant: a.id, etat: "terminee" })).mission;
  });

  afterAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
  });

  it("seule l'admin change ia_autorisee", async () => {
    const refus = await a.client.from("missions").update({ ia_autorisee: true }).eq("id", m);
    expect(refus.error?.message).toContain("reserve_admin");
    const ok = await admin.client.from("missions").update({ ia_autorisee: true }).eq("id", m).select("ia_autorisee").single();
    expect(ok.error).toBeNull();
    expect(ok.data!.ia_autorisee).toBe(true);
  });

  it("le journal note l'autorisation", async () => {
    expect(await journal(m, "ia_autorisee")).toEqual([{ autorisee: true }]);
  });

  it("demander_premier_jet refuse sans accord", async () => {
    await admin.client.from("missions").update({ ia_autorisee: false }).eq("id", m);
    expect((await demander(a, m, "synthese")).error?.message).toContain("ia_non_autorisee");
    await admin.client.from("missions").update({ ia_autorisee: true }).eq("id", m);
  });

  it("refuse un champ inconnu", async () => {
    expect((await demander(a, m, "contexte")).error?.message).toContain("champ_protege");
  });

  it("refuse un membre non affecté et un client", async () => {
    expect((await demander(b, m, "synthese")).error?.message).toContain("introuvable");
    expect((await demander(client, m, "synthese")).error?.message).toContain("introuvable");
  });

  it("refuse une mission close", async () => {
    await avecPostgresLocal((pg) => pg.query("update public.missions set ia_autorisee = true where id = $1", [close]));
    expect((await demander(a, close, "synthese")).error?.message).toContain("mission_close");
  });

  it("accepte le consultant de la mission et journalise le champ seul", async () => {
    const r = await demander(a, m, "synthese");
    expect(r.error).toBeNull();
    expect(await journal(m, "premier_jet")).toEqual([{ champ: "synthese" }]);
  });
});
