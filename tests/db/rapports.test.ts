import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { clientAnonyme } from "./client";
import { creerMembre, supprimerMembresDeTest, type MembreDeTest } from "./comptes";
import { creerMissionDeTest, supprimerDonneesDeTest } from "./fabriques";

const PDF = new TextEncoder().encode("%PDF-1.4\n% rapport de test\n");
const jour = (decalage = 0) => new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala" }).format(new Date(Date.now() + decalage * 86_400_000));

describe("audit : rapports, rédaction et envois", () => {
  let admin: MembreDeTest;
  let a: MembreDeTest;
  let b: MembreDeTest;
  let m1: string;
  let m2: string;
  let mb: string;

  const deposer = async (qui: MembreDeTest, mission: string) => {
    const chemin = `missions/${mission}/${randomUUID()}.pdf`;
    const r = await qui.client.storage.from("rapports").upload(chemin, PDF, { contentType: "application/pdf", upsert: false });
    expect(r.error).toBeNull();
    return chemin;
  };

  const versionner = (qui: MembreDeTest, mission: string, version: number, chemin: string) =>
    qui.client.from("rapports").insert({ mission_id: mission, version, chemin_stockage: chemin, taille: PDF.length }).select("id, version, genere_par").single();

  const nouvelleVersion = async (qui: MembreDeTest, mission: string, version: number) => {
    const r = await versionner(qui, mission, version, await deposer(qui, mission));
    expect(r.error).toBeNull();
    return r.data!.id as string;
  };

  beforeAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
    admin = await creerMembre({ role: "admin" });
    a = await creerMembre({ role: "consultant", nom: "Consultant A" });
    b = await creerMembre({ role: "consultant", nom: "Consultant B" });
    m1 = (await creerMissionDeTest({ consultant: a.id })).mission;
    m2 = (await creerMissionDeTest({ consultant: a.id })).mission;
    mb = (await creerMissionDeTest({ consultant: b.id })).mission;
  });

  afterAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
  });

  it("rédaction : upsert par a, invisible pour b, 6001 caractères refusés", async () => {
    expect((await a.client.from("redactions_rapport").upsert({ mission_id: m1, synthese: "Synthèse secrète" })).error).toBeNull();
    expect((await a.client.from("redactions_rapport").upsert({ mission_id: m1, synthese: "Synthèse revue", conclusion: "Fin" })).error).toBeNull();
    expect((await a.client.from("redactions_rapport").select("synthese, conclusion, contexte").eq("mission_id", m1).single()).data).toEqual({ synthese: "Synthèse revue", conclusion: "Fin", contexte: "" });
    expect((await b.client.from("redactions_rapport").select("mission_id").eq("mission_id", m1)).data ?? []).toHaveLength(0);
    expect((await b.client.from("redactions_rapport").upsert({ mission_id: m1, synthese: "Intrusion" })).error).not.toBeNull();
    expect((await a.client.from("redactions_rapport").upsert({ mission_id: m1, contexte: "x".repeat(6001) })).error).not.toBeNull();
  });

  it("version 1 : genere_par forcé, journal generation {version: 1}", async () => {
    const r = await versionner(a, m1, 1, await deposer(a, m1));
    expect(r.error).toBeNull();
    expect(r.data).toMatchObject({ version: 1, genere_par: a.id });
    const { data } = await a.client.from("journal_activite").select("action, details, portee_id").eq("entite", "rapport").eq("entite_id", r.data!.id);
    expect(data).toEqual([{ action: "generation", details: { version: 1 }, portee_id: m1 }]);
  });

  it("version déjà prise ou sautée : version_concurrente", async () => {
    expect((await versionner(a, m1, 1, await deposer(a, m1))).error?.message).toContain("version_concurrente");
    expect((await versionner(a, m1, 3, await deposer(a, m1))).error?.message).toContain("version_concurrente");
    expect((await versionner(a, m1, 2, await deposer(a, m1))).error).toBeNull();
  });

  it("fichier absent ou d'une autre mission : refus", async () => {
    expect((await versionner(a, m2, 1, `missions/${m2}/${randomUUID()}.pdf`)).error).not.toBeNull();
    expect((await versionner(a, m2, 1, await deposer(a, m1))).error).not.toBeNull();
  });

  it("une version est figée : ni modification, ni suppression, ni remplacement du fichier, même par l'admin", async () => {
    const chemin = await deposer(a, m2);
    const id = (await versionner(a, m2, 1, chemin)).data!.id as string;
    for (const qui of [a, admin]) {
      expect((await qui.client.from("rapports").update({ taille: 1 }).eq("id", id).select("id")).data ?? []).toHaveLength(0);
      expect((await qui.client.from("rapports").delete().eq("id", id).select("id")).data ?? []).toHaveLength(0);
      await qui.client.storage.from("rapports").remove([chemin]);
      expect((await qui.client.storage.from("rapports").upload(chemin, PDF, { contentType: "application/pdf", upsert: true })).error).not.toBeNull();
    }
    expect((await a.client.from("rapports").select("taille").eq("id", id).single()).data?.taille).toBe(PDF.length);
    expect((await a.client.storage.from("rapports").download(chemin)).error).toBeNull();
  });

  it("un fichier orphelin (sans version) se supprime", async () => {
    const chemin = await deposer(a, m2);
    expect((await a.client.storage.from("rapports").remove([chemin])).data).toHaveLength(1);
    expect((await a.client.storage.from("rapports").download(chemin)).error).not.toBeNull();
  });

  it("envoi : mission et auteur forcés, date future refusée, invisible pour b, suppression journalisée sans destinataire", async () => {
    const rapport = (await a.client.from("rapports").select("id").eq("mission_id", m1).eq("version", 1).single()).data!.id as string;
    const r = await a.client.from("envois_rapport").insert({ rapport_id: rapport, envoye_le: jour(), destinataire: "Secrétaire général secret" }).select("id, mission_id, note_par").single();
    expect(r.error).toBeNull();
    expect(r.data).toMatchObject({ mission_id: m1, note_par: a.id });
    expect((await a.client.from("envois_rapport").insert({ rapport_id: rapport, envoye_le: jour(1), destinataire: "Direction" })).error?.message).toContain("date_future");
    expect((await b.client.from("envois_rapport").select("id").eq("id", r.data!.id)).data ?? []).toHaveLength(0);
    expect((await b.client.from("envois_rapport").insert({ rapport_id: rapport, envoye_le: jour(), destinataire: "Direction" })).error).not.toBeNull();
    expect((await a.client.from("envois_rapport").delete().eq("id", r.data!.id).select("id")).data).toHaveLength(1);
    const { data } = await a.client.from("journal_activite").select("action, details").eq("entite", "envoi").eq("entite_id", r.data!.id).order("id");
    expect(data).toEqual([
      { action: "creation", details: { version: 1 } },
      { action: "suppression", details: { version: 1 } },
    ]);
    expect(JSON.stringify(data)).not.toContain("secret");
  });

  it("envoi sur la version d'une mission de b : refusé ; sur une autre mission de a : mission du rapport", async () => {
    const vb = await nouvelleVersion(b, mb, 1);
    expect((await a.client.from("envois_rapport").insert({ rapport_id: vb, envoye_le: jour(), destinataire: "Direction" })).error).not.toBeNull();
    const v2 = (await a.client.from("rapports").select("id").eq("mission_id", m2).eq("version", 1).single()).data!.id as string;
    const r = await a.client.from("envois_rapport").insert({ rapport_id: v2, envoye_le: jour(), destinataire: "Direction" }).select("mission_id").single();
    expect(r.data?.mission_id).toBe(m2);
  });

  it("mission close : rédaction, version, envoi et dépôt refusés ; lecture et téléchargement permis", async () => {
    const { mission: m } = await creerMissionDeTest({ consultant: a.id });
    const chemin = await deposer(a, m);
    const id = (await versionner(a, m, 1, chemin)).data!.id as string;
    const suivant = await deposer(a, m);
    await admin.client.from("missions").update({ etat: "terminee" }).eq("id", m);
    for (const qui of [a, admin]) {
      expect((await qui.client.from("redactions_rapport").upsert({ mission_id: m, synthese: "Tard" })).error).not.toBeNull();
      expect((await versionner(qui, m, 2, suivant)).error?.message).toContain("mission_close");
      expect((await qui.client.from("envois_rapport").insert({ rapport_id: id, envoye_le: jour(), destinataire: "Direction" })).error?.message).toContain("mission_close");
      expect((await qui.client.storage.from("rapports").upload(`missions/${m}/${randomUUID()}.pdf`, PDF, { contentType: "application/pdf" })).error).not.toBeNull();
      expect((await qui.client.from("rapports").select("id").eq("id", id)).data).toHaveLength(1);
      expect((await qui.client.storage.from("rapports").download(chemin)).error).toBeNull();
    }
  });

  it("anonyme : rien", async () => {
    const anonyme = clientAnonyme();
    for (const table of ["rapports", "envois_rapport", "redactions_rapport"]) {
      expect((await anonyme.from(table).select("*")).data ?? [], table).toHaveLength(0);
    }
  });
});
