import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { avecPostgresLocal } from "./client";
import { creerMembre, supprimerMembresDeTest, type MembreDeTest } from "./comptes";
import { creerMissionDeTest, supprimerDonneesDeTest } from "./fabriques";
import { deposerVersion, jourDouala, mettreADisposition, prevoirAction, recommander } from "./fabriques-client";

type Plan = { id: string; intitule: string; groupe: string; actions: { intitule: string; statut: string; en_retard: boolean; echeance: string }[] }[];

describe("espace client : lecture par fonctions dédiées", () => {
  let a: MembreDeTest;
  let c1: MembreDeTest;
  let c2: MembreDeTest;
  let mv: string;
  let mn: string;
  let mautre: string;
  let v1: { id: string; chemin: string };
  let v2: { id: string; chemin: string };
  let vAutre: { id: string; chemin: string };

  const sql = (q: string, p: unknown[] = []) => avecPostgresLocal((pg) => pg.query(q, p));

  beforeAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
    a = await creerMembre({ role: "consultant", nom: "Consultant A" });
    const m1 = await creerMissionDeTest({ consultant: a.id });
    mv = m1.mission;
    mn = (await avecPostgresLocal((pg) =>
      pg.query("insert into public.missions (institution_id, titre, consultant_id) values ($1, 'Mission cachée', $2) returning id", [m1.institution, a.id]),
    )).rows[0].id;
    const m2 = await creerMissionDeTest({ consultant: a.id });
    mautre = m2.mission;
    await sql("update public.missions set visible_client = true, titre = 'Audit du site' where id = any($1::uuid[])", [[mv, mautre]]);

    const moyen = await recommander(a, mv, { intitule: "Publier chaque semaine", effet: "moyen", description: "Description interne confidentielle" });
    const fort = await recommander(a, mv, { intitule: "Nommer un responsable du site", effet: "fort" });
    await recommander(a, mv, { intitule: "Voter un budget", effet: "fort", depend: true });
    await prevoirAction(a, fort, { intitule: "Rédiger la fiche de poste", echeance: jourDouala(-1) });
    await prevoirAction(a, fort, { intitule: "Désigner la personne", echeance: jourDouala(10), statut: "faite" });
    await prevoirAction(a, moyen, { intitule: "Tenir le calendrier", echeance: jourDouala(20), statut: "en_cours" });

    v1 = await deposerVersion(a, mv, 1);
    v2 = await deposerVersion(a, mv, 2);
    vAutre = await deposerVersion(a, mautre, 1);
    await mettreADisposition(a, vAutre.id);
    await deposerVersion(a, mn, 1).then((v) => mettreADisposition(a, v.id));

    c1 = await creerMembre({ role: "client", institution: m1.institution, nom: "Directrice Une" });
    c2 = await creerMembre({ role: "client", institution: m2.institution, nom: "Directeur Deux" });
  });

  afterAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
  });

  it("client_profil renvoie nom, e-mail et institution ; rien pour un membre de l'équipe", async () => {
    const nomInstitution = (await sql("select i.nom from public.institutions i join public.missions m on m.institution_id = i.id where m.id = $1", [mv])).rows[0].nom;
    expect((await c1.client.rpc("client_profil")).data).toEqual([{ nom: "Directrice Une", email: c1.email, institution: nomInstitution }]);
    expect((await a.client.rpc("client_profil")).data).toEqual([]);
  });

  it("avant toute mise à disposition : mv listée avec plan_disponible faux et compteurs nuls ; client_plan(mv) est null", async () => {
    const r = await c1.client.rpc("client_missions");
    expect(r.error).toBeNull();
    expect(r.data).toEqual([
      expect.objectContaining({ id: mv, titre: "Audit du site", etat: "en_cours", versions: 0, plan_disponible: false, actions_total: null, actions_faites: null, actions_en_retard: null }),
    ]);
    expect((await c1.client.rpc("client_plan", { p_mission: mv })).data).toBeNull();
  });

  it("après mise à disposition de la version 1 : compteurs exacts et plan ordonné", async () => {
    await mettreADisposition(a, v1.id);
    const [m] = (await c1.client.rpc("client_missions")).data!;
    expect(m).toMatchObject({ versions: 1, plan_disponible: true, actions_total: 3, actions_faites: 1, actions_en_retard: 1 });
    const plan = (await c1.client.rpc("client_plan", { p_mission: mv })).data as Plan;
    expect(plan.map((r) => [r.groupe, r.intitule])).toEqual([
      ["seul", "Nommer un responsable du site"],
      ["seul", "Publier chaque semaine"],
      ["direction", "Voter un budget"],
    ]);
    expect(plan[0].actions.map((x) => [x.intitule, x.statut, x.en_retard])).toEqual([
      ["Rédiger la fiche de poste", "a_faire", true],
      ["Désigner la personne", "faite", false],
    ]);
    expect(plan[2].actions).toEqual([]);
    expect(JSON.stringify(plan)).not.toContain("confidentielle");
    expect(Object.keys(plan[0]).sort()).toEqual(["actions", "groupe", "id", "intitule"]);
    expect(Object.keys(plan[0].actions[0]).sort()).toEqual(["echeance", "en_retard", "id", "indicateur", "intitule", "responsable", "statut"]);
  });

  it("seule mv est listée : ni mn (non visible) ni mautre (autre institution)", async () => {
    expect(((await c1.client.rpc("client_missions")).data ?? []).map((m: { id: string }) => m.id)).toEqual([mv]);
    for (const m of [mn, mautre]) {
      expect((await c1.client.rpc("client_plan", { p_mission: m })).data).toBeNull();
      expect((await c1.client.rpc("client_rapports", { p_mission: m })).data).toEqual([]);
    }
  });

  it("client_rapports ne liste que les versions mises à disposition, sans version retirée", async () => {
    await mettreADisposition(a, v2.id);
    expect(((await c1.client.rpc("client_rapports", { p_mission: mv })).data ?? []).map((r: { version: number }) => r.version)).toEqual([2, 1]);
    await a.client.from("rapports_client").delete().eq("rapport_id", v2.id);
    const r = (await c1.client.rpc("client_rapports", { p_mission: mv })).data!;
    expect(r).toEqual([expect.objectContaining({ id: v1.id, version: 1, chemin_stockage: v1.chemin })]);
  });

  it("stockage : c1 signe l'URL de la version disponible ; refus pour une version non disponible, retirée, et pour c2", async () => {
    expect((await c1.client.storage.from("rapports").createSignedUrl(v1.chemin, 60)).error).toBeNull();
    expect((await c1.client.storage.from("rapports").createSignedUrl(v2.chemin, 60)).error).not.toBeNull();
    expect((await c1.client.storage.from("rapports").createSignedUrl(vAutre.chemin, 60)).error).not.toBeNull();
    expect((await c2.client.storage.from("rapports").createSignedUrl(v1.chemin, 60)).error).not.toBeNull();
    expect((await c2.client.storage.from("rapports").createSignedUrl(vAutre.chemin, 60)).error).toBeNull();
  });

  it("client_plan départage des recommandations au même instant par l'identifiant, comme l'équipe et le PDF", async () => {
    const ids = (await sql(
      `insert into public.recommandations (mission_id, intitule, effet_attendu, effort, created_at)
       select $1, 'Ex aequo ' || g, 'fort', 'faible', '2026-12-01 10:00:00.123456+00' from generate_series(1, 4) g returning id`,
      [mautre],
    )).rows.map((r) => r.id as string);
    try {
      const plan = (await c2.client.rpc("client_plan", { p_mission: mautre })).data as Plan;
      expect(plan.map((r) => r.id)).toEqual([...ids].sort());
    } finally {
      await sql("delete from public.recommandations where id = any($1::uuid[])", [ids]);
    }
  });

  it("mission close : actions_en_retard = 0 et en_retard faux partout", async () => {
    await sql("update public.missions set etat = 'terminee', cloturee_le = now() where id = $1", [mv]);
    try {
      const [m] = (await c1.client.rpc("client_missions")).data!;
      expect(m).toMatchObject({ etat: "terminee", actions_en_retard: 0 });
      expect(m.cloturee_le).not.toBeNull();
      const plan = (await c1.client.rpc("client_plan", { p_mission: mv })).data as Plan;
      expect(plan.flatMap((r) => r.actions).some((x) => x.en_retard)).toBe(false);
    } finally {
      await sql("update public.missions set etat = 'en_cours', cloturee_le = null where id = $1", [mv]);
    }
  });

  it("compte client désactivé : rien", async () => {
    await sql("update public.profils set actif = false where id = $1", [c1.id]);
    try {
      expect((await c1.client.rpc("client_profil")).data).toEqual([]);
      expect((await c1.client.rpc("client_missions")).data).toEqual([]);
      expect((await c1.client.rpc("client_plan", { p_mission: mv })).data).toBeNull();
      expect((await c1.client.rpc("client_rapports", { p_mission: mv })).data).toEqual([]);
      expect((await c1.client.storage.from("rapports").createSignedUrl(v1.chemin, 60)).error).not.toBeNull();
    } finally {
      await sql("update public.profils set actif = true where id = $1", [c1.id]);
    }
  });

  it("un client n'obtient rien des tables ni des aides de l'équipe", async () => {
    for (const table of ["missions", "recommandations", "actions", "rapports", "rapports_client", "observations", "pieces_jointes", "notes_internes", "journal_activite", "institutions", "redactions_rapport", "envois_rapport"]) {
      expect((await c1.client.from(table).select("*")).data ?? [], table).toEqual([]);
    }
    expect((await c1.client.rpc("mission_ouverte", { m: mv })).data).toBe(false);
    expect((await c1.client.rpc("mission_fermee", { m: mv })).data).toBe(false);
    expect((await c1.client.rpc("est_consultant_de_mission", { m: mv })).data).toBe(false);
    const inst = (await sql("select institution_id from public.missions where id = $1", [mv])).rows[0].institution_id;
    expect((await c1.client.rpc("institution_liee", { i: inst })).data).toBe(false);
    // Et l'équipe garde son usage des aides.
    expect((await a.client.rpc("mission_ouverte", { m: mv })).data).toBe(true);
  });

  it("un client ne déduit pas le nombre de versions en tentant d'en écrire une", async () => {
    const essai = (version: number) =>
      c1.client.from("rapports").insert({ mission_id: mv, version, chemin_stockage: `missions/${mv}/inexistant.pdf`, taille: 10 });
    const [e1, e3, e9] = await Promise.all([essai(1), essai(3), essai(9)]);
    expect(e1.error).not.toBeNull();
    expect([e3.error?.message, e9.error?.message]).toEqual([e1.error?.message, e1.error?.message]);
  });

  it("un membre de l'équipe n'obtient rien des fonctions client", async () => {
    expect((await a.client.rpc("client_missions")).data).toEqual([]);
    expect((await a.client.rpc("client_plan", { p_mission: mv })).data).toBeNull();
    expect((await a.client.rpc("client_rapports", { p_mission: mv })).data).toEqual([]);
  });
});
