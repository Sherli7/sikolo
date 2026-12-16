import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { clientAnonyme } from "./client";
import { creerMembre, supprimerMembresDeTest, type MembreDeTest } from "./comptes";
import { creerMissionDeTest, supprimerDonneesDeTest } from "./fabriques";

/** Date du jour à Douala décalée de n jours, au format AAAA-MM-JJ. */
function jourADouala(decalage = 0): string {
  const d = new Date(Date.now() + decalage * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Douala" }).format(d);
}

const OBSERVATION = { niveau: 2, observe_le: jourADouala(), nature: "fait_observe", support: "Facebook", constat: "Dernière publication le 10 août." };

describe("audit : grille et observations", () => {
  let admin: MembreDeTest;
  let a: MembreDeTest;
  let b: MembreDeTest;
  let mission: string;

  beforeAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
    admin = await creerMembre({ role: "admin" });
    a = await creerMembre({ role: "consultant", nom: "Consultant A" });
    b = await creerMembre({ role: "consultant", nom: "Consultant B" });
    mission = (await creerMissionDeTest({ consultant: a.id })).mission;
  });

  afterAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
  });

  const observer = (qui: MembreDeTest, extra: Record<string, unknown> = {}, m = mission) =>
    qui.client.from("observations").insert({ mission_id: m, ...OBSERVATION, ...extra }).select("id, auteur_id").single();

  it("la grille compte 8, 8 et 6 critères actifs, et le premier du niveau 1 est n1_proprietaires", async () => {
    const { data } = await a.client.from("criteres_audit").select("niveau, code, ordre").eq("actif", true).order("niveau").order("ordre");
    const parNiveau = [1, 2, 3].map((n) => data!.filter((c) => c.niveau === n).length);
    expect(parNiveau).toEqual([8, 8, 6]);
    expect(data!.find((c) => c.niveau === 1)?.code).toBe("n1_proprietaires");
    expect((await clientAnonyme().from("criteres_audit").select("id")).data ?? []).toHaveLength(0);
  });

  it("A crée, lit, modifie et supprime une observation sur sa mission ; auteur_id = A", async () => {
    const r = await observer(a);
    expect(r.error).toBeNull();
    expect(r.data?.auteur_id).toBe(a.id);
    const id = r.data!.id;
    expect((await a.client.from("observations").select("id").eq("id", id)).data).toHaveLength(1);
    const maj = await a.client.from("observations").update({ constat: "Constat corrigé." }).eq("id", id).select("constat").single();
    expect(maj.data?.constat).toBe("Constat corrigé.");
    expect((await a.client.from("observations").delete().eq("id", id).select("id")).data).toHaveLength(1);
  });

  it("B ne voit pas les observations de A ; anonyme ne voit rien", async () => {
    const r = await observer(a);
    const id = r.data!.id;
    expect((await b.client.from("observations").select("id").eq("id", id)).data ?? []).toHaveLength(0);
    expect((await b.client.from("observations").update({ constat: "Intrusion" }).eq("id", id).select("id")).data ?? []).toHaveLength(0);
    expect((await b.client.from("observations").delete().eq("id", id).select("id")).data ?? []).toHaveLength(0);
    expect((await observer(b)).error).not.toBeNull();
    const anonyme = clientAnonyme();
    expect((await anonyme.from("observations").select("id")).data ?? []).toHaveLength(0);
    expect((await anonyme.from("observations").insert({ mission_id: mission, ...OBSERVATION })).error).not.toBeNull();
    expect((await admin.client.from("observations").select("id").eq("id", id)).data).toHaveLength(1);
  });

  it("observation datée de demain à Douala : refus date_future", async () => {
    const r = await observer(a, { observe_le: jourADouala(1) });
    expect(r.error?.message).toContain("date_future");
  });

  it("critère de niveau 1 sur une observation de niveau 3 : refus critere_niveau", async () => {
    const { data: c } = await a.client.from("criteres_audit").select("id").eq("code", "n1_proprietaires").single();
    const r = await observer(a, { niveau: 3, critere_id: c!.id });
    expect(r.error?.message).toContain("critere_niveau");
    expect((await observer(a, { niveau: 1, critere_id: c!.id })).error).toBeNull();
  });

  it("mission close : insert, update et delete refusés avec mission_close, même pour l'admin ; select permis", async () => {
    const { mission: m } = await creerMissionDeTest({ consultant: a.id });
    const id = (await observer(a, {}, m)).data!.id;
    expect((await admin.client.from("missions").update({ etat: "terminee" }).eq("id", m).select("id")).data).toHaveLength(1);
    for (const qui of [a, admin]) {
      expect((await observer(qui, {}, m)).error?.message).toContain("mission_close");
      expect((await qui.client.from("observations").update({ constat: "Après clôture" }).eq("id", id)).error?.message).toContain("mission_close");
      expect((await qui.client.from("observations").delete().eq("id", id)).error?.message).toContain("mission_close");
      expect((await qui.client.from("observations").select("id").eq("id", id)).data).toHaveLength(1);
    }
  });

  it("mission_id et auteur_id ne changent pas", async () => {
    const id = (await observer(a)).data!.id;
    const { mission: autre } = await creerMissionDeTest({ consultant: a.id });
    expect((await a.client.from("observations").update({ mission_id: autre }).eq("id", id)).error).not.toBeNull();
    expect((await admin.client.from("observations").update({ auteur_id: admin.id }).eq("id", id)).error).not.toBeNull();
    const { data } = await a.client.from("observations").select("mission_id, auteur_id").eq("id", id).single();
    expect(data).toEqual({ mission_id: mission, auteur_id: a.id });
  });

  it("pieces_jointes : la 11ᵉ capture d'une observation est refusée avec trop_de_captures", async () => {
    const id = (await observer(a)).data!.id;
    const piece = (n: number) => ({
      observation_id: id,
      chemin_stockage: `missions/${mission}/observations/${id}/${n}-${Math.random().toString(36).slice(2)}.png`,
      type_mime: "image/png",
      taille: 100,
    });
    for (let n = 1; n <= 10; n++) {
      const r = await a.client.from("pieces_jointes").insert(piece(n)).select("mission_id, capture_le").single();
      expect(r.error).toBeNull();
      expect(r.data).toEqual({ mission_id: mission, capture_le: OBSERVATION.observe_le });
    }
    expect((await a.client.from("pieces_jointes").insert(piece(11))).error?.message).toContain("trop_de_captures");
    expect((await b.client.from("pieces_jointes").select("id").eq("observation_id", id)).data ?? []).toHaveLength(0);
    expect((await b.client.from("pieces_jointes").insert({ ...piece(12), observation_id: id })).error).not.toBeNull();
  });

  it("journal : une capture retirée seule est notée avec son niveau ; emportée avec son observation, elle ne l'est pas", async () => {
    const piece = (obs: string) => ({ observation_id: obs, chemin_stockage: `missions/${mission}/observations/${obs}/${crypto.randomUUID()}.png`, type_mime: "image/png", taille: 100 });
    const journal = async (capture: string) =>
      (await a.client.from("journal_activite").select("action, details").eq("entite", "capture").eq("entite_id", capture).order("id")).data ?? [];

    const obs1 = (await observer(a, { niveau: 1 })).data!.id;
    const seule = (await a.client.from("pieces_jointes").insert(piece(obs1)).select("id").single()).data!.id;
    await a.client.from("pieces_jointes").delete().eq("id", seule);
    expect(await journal(seule)).toEqual([
      { action: "ajout_capture", details: { niveau: 1 } },
      { action: "suppression_capture", details: { niveau: 1 } },
    ]);

    const obs2 = (await observer(a, { niveau: 2 })).data!.id;
    const emportee = (await a.client.from("pieces_jointes").insert(piece(obs2)).select("id").single()).data!.id;
    await a.client.from("observations").delete().eq("id", obs2);
    expect((await journal(emportee)).map((l) => l.action)).toEqual(["ajout_capture"]);
  });

  it("journal : création, modification et suppression d'observation inscrites en portée mission, sans le constat", async () => {
    const id = (await observer(a, { niveau: 3, constat: "Constat secret du journal." })).data!.id;
    await a.client.from("observations").update({ constat: "Autre constat secret." }).eq("id", id);
    await a.client.from("observations").delete().eq("id", id);
    const { data } = await a.client
      .from("journal_activite")
      .select("action, details, portee, portee_id")
      .eq("entite", "observation")
      .eq("entite_id", id)
      .order("id");
    expect(data?.map((l) => l.action)).toEqual(["creation", "modification", "suppression"]);
    for (const l of data!) {
      expect(l).toMatchObject({ portee: "mission", portee_id: mission, details: { niveau: 3 } });
      expect(JSON.stringify(l)).not.toContain("secret");
    }
  });
});

describe("audit : stockage des captures", () => {
  const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");
  let admin: MembreDeTest;
  let a: MembreDeTest;
  let b: MembreDeTest;
  let mission: string;
  const chemin = (m: string, nom = `${crypto.randomUUID()}.png`) => `missions/${m}/observations/${crypto.randomUUID()}/${nom}`;
  const deposer = (qui: MembreDeTest, c: string, type = "image/png") => qui.client.storage.from("audit").upload(c, PNG, { contentType: type });

  beforeAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
    admin = await creerMembre({ role: "admin" });
    a = await creerMembre({ role: "consultant", nom: "Consultant A" });
    b = await creerMembre({ role: "consultant", nom: "Consultant B" });
    mission = (await creerMissionDeTest({ consultant: a.id })).mission;
  });

  afterAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
  });

  it("A dépose puis lit une capture sous sa mission ; createSignedUrl réussit", async () => {
    const c = chemin(mission);
    expect((await deposer(a, c)).error).toBeNull();
    const url = await a.client.storage.from("audit").createSignedUrl(c, 600);
    expect(url.error).toBeNull();
    expect(url.data?.signedUrl).toContain("token=");
    expect((await admin.client.storage.from("audit").createSignedUrl(c, 600)).error).toBeNull();
  });

  it("B ne lit ni n'écrit chez A", async () => {
    const c = chemin(mission);
    await deposer(a, c);
    expect((await deposer(b, chemin(mission))).error).not.toBeNull();
    expect((await b.client.storage.from("audit").createSignedUrl(c, 600)).error).not.toBeNull();
    const dossier = c.split("/").slice(0, 4).join("/");
    expect((await b.client.storage.from("audit").list(dossier)).data ?? []).toHaveLength(0);
    expect((await b.client.storage.from("audit").remove([c])).data ?? []).toHaveLength(0);
    expect((await a.client.storage.from("audit").createSignedUrl(c, 600)).error).toBeNull();
  });

  it("anonyme : rien", async () => {
    const c = chemin(mission);
    await deposer(a, c);
    const anonyme = clientAnonyme();
    expect((await anonyme.storage.from("audit").createSignedUrl(c, 600)).error).not.toBeNull();
    expect((await anonyme.storage.from("audit").upload(chemin(mission), PNG, { contentType: "image/png" })).error).not.toBeNull();
  });

  it("chemin non uuid ou hors observations/ : refus sans erreur de conversion", async () => {
    for (const c of ["missions/pas-un-uuid/observations/x/y.png", `missions/${mission}/autre/x.png`, `ailleurs/${mission}/observations/x/y.png`]) {
      const r = await deposer(a, c);
      expect(r.error).not.toBeNull();
      expect(r.error?.message ?? "").not.toMatch(/invalid input syntax/i);
    }
  });

  it("mission close : dépôt et suppression refusés, lecture permise", async () => {
    const { mission: m } = await creerMissionDeTest({ consultant: a.id });
    const c = chemin(m);
    expect((await deposer(a, c)).error).toBeNull();
    await admin.client.from("missions").update({ etat: "terminee" }).eq("id", m);
    expect((await deposer(a, chemin(m))).error).not.toBeNull();
    expect((await a.client.storage.from("audit").remove([c])).data ?? []).toHaveLength(0);
    expect((await a.client.storage.from("audit").createSignedUrl(c, 600)).error).toBeNull();
  });

  it("fichier image/gif refusé par le bucket", async () => {
    expect((await deposer(a, chemin(mission, "x.gif"), "image/gif")).error).not.toBeNull();
  });
});
