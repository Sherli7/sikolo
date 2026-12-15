import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { avecPostgresLocal } from "./client";
import { creerMembre, supprimerMembresDeTest, type MembreDeTest } from "./comptes";
import { creerDemande, creerMissionDeTest, PREFIXE_INSTITUTION, supprimerDonneesDeTest } from "./fabriques";

const nomInstitution = () => `${PREFIXE_INSTITUTION} ${Math.random().toString(36).slice(2, 8)}`;

describe("institutions, missions et conversion", () => {
  let admin: MembreDeTest;
  let a: MembreDeTest;
  let b: MembreDeTest;

  /** Conversion par l'administration, avec une nouvelle institution et le contact de la demande. */
  const convertir = (demande: string, extra: Record<string, unknown> = {}, qui: MembreDeTest = admin) =>
    qui.client.rpc("convertir_demande", {
      p_demande: demande,
      p_nouvelle_institution: { nom: nomInstitution(), type: "universite", ville: "Yaoundé" },
      p_contact: { nom: "Personne Test", fonction: "Chargée de communication", email: "contact@exemple.org" },
      p_titre: "Audit du site et des réseaux",
      p_formule: "diagnostic",
      ...extra,
    });

  /** Crée une mission sans demande sur une institution, attribuée à un consultant. */
  async function creerMission(institution: string, consultant: string): Promise<string> {
    const r = await admin.client
      .from("missions")
      .insert({ institution_id: institution, titre: "Mission de test", consultant_id: consultant })
      .select("id, etape")
      .single();
    expect(r.error).toBeNull();
    expect(r.data?.etape).toBe(1);
    return r.data!.id;
  }

  beforeAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
    admin = await creerMembre({ role: "admin" });
    a = await creerMembre({ role: "consultant", nom: "Consultant A" });
    b = await creerMembre({ role: "consultant", nom: "Consultant B" });
  });

  afterAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
  });

  it("la conversion crée une mission à l'étape 2 pour le consultant assigné ; une seule fois", async () => {
    const demande = await creerDemande({ assignee: a.id, statut: "en_qualification" });
    const r = await convertir(demande);
    expect(r.error).toBeNull();
    const mission = r.data as string;

    const m = await admin.client.from("missions").select("etape, consultant_id, demande_id, formule, etat").eq("id", mission).single();
    expect(m.data).toMatchObject({ etape: 2, consultant_id: a.id, demande_id: demande, formule: "diagnostic", etat: "en_cours" });
    const d = await admin.client.from("demandes").select("statut, mission_id, institution_id").eq("id", demande).single();
    expect(d.data?.statut).toBe("convertie");
    expect(d.data?.mission_id).toBe(mission);
    const contacts = await admin.client.from("contacts_institution").select("nom").eq("institution_id", d.data!.institution_id);
    expect(contacts.data?.map((c) => c.nom)).toEqual(["Personne Test"]);

    const encore = await convertir(demande);
    expect(encore.error?.message).toContain("deja_convertie");
    const toutes = await admin.client.from("missions").select("id").eq("demande_id", demande);
    expect(toutes.data).toHaveLength(1);
  });

  it("deux conversions simultanées : une seule réussit", async () => {
    const demande = await creerDemande({ assignee: a.id });
    const resultats = await Promise.all([convertir(demande), convertir(demande)]);
    expect(resultats.filter((r) => !r.error)).toHaveLength(1);
    expect(resultats.find((r) => r.error)?.error?.message).toContain("deja_convertie");
    const toutes = await admin.client.from("missions").select("id").eq("demande_id", demande);
    expect(toutes.data).toHaveLength(1);
  });

  it("un consultant ne convertit pas, même une demande qui lui est assignée", async () => {
    const demande = await creerDemande({ assignee: a.id });
    const r = await convertir(demande, {}, a);
    expect(r.error?.message).toContain("reserve_admin");
    const d = await admin.client.from("demandes").select("statut").eq("id", demande).single();
    expect(d.data?.statut).toBe("nouvelle");
  });

  it("institution partagée : chacun ne voit que ses missions, leurs notes et leur journal", async () => {
    const demande = await creerDemande();
    const r = await convertir(demande, { p_consultant: a.id });
    const m1 = r.data as string;
    const { data: d } = await admin.client.from("demandes").select("institution_id").eq("id", demande).single();
    const institution = d!.institution_id as string;
    const m2 = await creerMission(institution, b.id);

    expect((await b.client.from("notes_internes").insert({ mission_id: m2, contenu: "Note de B." })).error).toBeNull();
    expect((await b.client.from("missions").update({ etape: 2 }).eq("id", m2).select("id")).data).toHaveLength(1);

    // A : l'institution, ses contacts, M1 et la demande d'origine de M1 ; rien de M2.
    expect((await a.client.from("institutions").select("id").eq("id", institution)).data).toHaveLength(1);
    expect((await a.client.from("contacts_institution").select("id").eq("institution_id", institution)).data).toHaveLength(1);
    expect((await a.client.from("missions").select("id").eq("id", m1)).data).toHaveLength(1);
    expect((await a.client.from("demandes").select("id").eq("id", demande)).data).toHaveLength(1);
    expect((await a.client.from("missions").select("id").eq("id", m2)).data ?? []).toHaveLength(0);
    expect((await a.client.from("notes_internes").select("id").eq("mission_id", m2)).data ?? []).toHaveLength(0);
    expect((await a.client.from("journal_activite").select("id").eq("portee_id", m2)).data ?? []).toHaveLength(0);
    expect((await a.client.from("notes_internes").insert({ mission_id: m2, contenu: "Intrusion" })).error).not.toBeNull();

    // B : symétrique.
    expect((await b.client.from("institutions").select("id").eq("id", institution)).data).toHaveLength(1);
    expect((await b.client.from("missions").select("id").eq("id", m1)).data ?? []).toHaveLength(0);
    expect((await b.client.from("demandes").select("id").eq("id", demande)).data ?? []).toHaveLength(0);
    expect((await b.client.from("journal_activite").select("action").eq("portee_id", m2)).data?.map((l) => l.action)).toEqual(
      expect.arrayContaining(["creation", "changement_etape", "creation_note"]),
    );

    // L'administration réassigne M1 à B : A perd M1 et la demande d'origine.
    expect((await admin.client.from("missions").update({ consultant_id: b.id }).eq("id", m1).select("id")).data).toHaveLength(1);
    expect((await a.client.from("missions").select("id").eq("id", m1)).data ?? []).toHaveLength(0);
    expect((await a.client.from("demandes").select("id").eq("id", demande)).data ?? []).toHaveLength(0);
    expect((await a.client.from("institutions").select("id").eq("id", institution)).data ?? []).toHaveLength(0);
    expect((await b.client.from("demandes").select("id").eq("id", demande)).data).toHaveLength(1);
  });

  it("un consultant ne réassigne pas sa mission", async () => {
    const demande = await creerDemande({ assignee: a.id });
    const mission = (await convertir(demande)).data as string;
    const r = await a.client.from("missions").update({ consultant_id: b.id }).eq("id", mission);
    expect(r.error?.message).toContain("reserve_admin");
  });

  it("changements d'étape dans les deux sens, journalisés avec avant et après", async () => {
    const demande = await creerDemande({ assignee: a.id });
    const mission = (await convertir(demande)).data as string;
    for (const etape of [4, 3]) {
      const r = await a.client.from("missions").update({ etape }).eq("id", mission).select("etape").single();
      expect(r.error).toBeNull();
      expect(r.data?.etape).toBe(etape);
    }
    const { data } = await a.client
      .from("journal_activite")
      .select("details")
      .eq("portee_id", mission)
      .eq("action", "changement_etape")
      .order("id");
    expect(data?.map((l) => l.details)).toEqual([
      { avant: 2, apres: 4 },
      { avant: 4, apres: 3 },
    ]);
  });

  it("clôture : motif obligatoire pour un abandon ; mission close figée ; seule l'administration rouvre", async () => {
    const demande = await creerDemande({ assignee: a.id });
    const mission = (await convertir(demande)).data as string;

    const sansMotif = await a.client.from("missions").update({ etat: "abandonnee" }).eq("id", mission);
    expect(sansMotif.error?.message).toContain("motif_obligatoire");
    const avecMotif = await a.client
      .from("missions")
      .update({ etat: "abandonnee", motif_cloture: "Budget gelé par l'institution." })
      .eq("id", mission)
      .select("etat, cloturee_le")
      .single();
    expect(avecMotif.error).toBeNull();
    expect(avecMotif.data?.cloturee_le).not.toBeNull();

    const etape = await a.client.from("missions").update({ etape: 5 }).eq("id", mission);
    expect(etape.error?.message).toContain("mission_close");
    const rouvrir = await a.client.from("missions").update({ etat: "en_cours" }).eq("id", mission);
    expect(rouvrir.error?.message).toContain("reserve_admin");

    const parAdmin = await admin.client.from("missions").update({ etat: "en_cours" }).eq("id", mission).select("etat, cloturee_le, motif_cloture").single();
    expect(parAdmin.data).toEqual({ etat: "en_cours", cloturee_le: null, motif_cloture: null });
    const { data: journal } = await admin.client.from("journal_activite").select("action").eq("portee_id", mission).order("id");
    expect(journal?.map((l) => l.action)).toEqual(expect.arrayContaining(["cloture", "reouverture"]));
  });

  it("tableau de bord : un consultant ne compte que ses missions en cours", async () => {
    const institution = (await admin.client.from("institutions").insert({ nom: nomInstitution() }).select("id").single()).data!.id;
    await creerMission(institution, b.id);
    const tbA = await a.client.rpc("tableau_de_bord");
    const tbAdmin = await admin.client.rpc("tableau_de_bord");
    expect(tbA.error).toBeNull();
    const total = (tb: { missions_en_cours_par_etape: Record<string, number> }) =>
      Object.values(tb.missions_en_cours_par_etape).reduce((s, n) => s + n, 0);
    const { data: missionsA } = await avecPostgresLocal((pg) =>
      pg.query("select count(*)::int as n from public.missions where consultant_id = $1 and etat = 'en_cours'", [a.id]).then((r) => ({ data: r.rows[0].n as number })),
    );
    expect(total(tbA.data)).toBe(missionsA);
    expect(total(tbAdmin.data)).toBeGreaterThan(total(tbA.data));
    expect(Object.keys(tbA.data.missions_en_cours_par_etape)).toHaveLength(11);
  });

  it("les institutions et les missions ne se créent que par l'administration", async () => {
    expect((await a.client.from("institutions").insert({ nom: nomInstitution() })).error).not.toBeNull();
    const institution = (await admin.client.from("institutions").insert({ nom: nomInstitution() }).select("id").single()).data!.id;
    expect((await a.client.from("missions").insert({ institution_id: institution, titre: "Mission pirate" })).error).not.toBeNull();
    const siteHttp = await admin.client.from("institutions").update({ site_web: "http://exemple.org" }).eq("id", institution);
    expect(siteHttp.error).not.toBeNull();
  });
});

describe("corrections de la relecture finale", () => {
  let admin: MembreDeTest;
  let a: MembreDeTest;

  beforeAll(async () => {
    admin = await creerMembre({ role: "admin" });
    a = await creerMembre({ role: "consultant", nom: "Consultant A" });
  });

  afterAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
  });

  async function missionDeA(): Promise<string> {
    const institution = (await admin.client.from("institutions").insert({ nom: nomInstitution() }).select("id").single()).data!.id;
    const r = await admin.client.from("missions").insert({ institution_id: institution, titre: "Mission close", consultant_id: a.id }).select("id").single();
    return r.data!.id;
  }

  it("le motif d'abandon reste sur la mission, jamais dans le journal immuable", async () => {
    const mission = await missionDeA();
    const motif = "M. Personne Test, recteur, ne répond plus.";
    expect((await a.client.from("missions").update({ etat: "abandonnee", motif_cloture: motif }).eq("id", mission)).error).toBeNull();
    const { data } = await admin.client.from("journal_activite").select("details").eq("portee_id", mission).eq("action", "cloture");
    expect(data).toHaveLength(1);
    expect(JSON.stringify(data)).not.toContain("Personne Test");
    expect(data![0].details).toEqual({ etat: "abandonnee", motif_renseigne: true });
  });

  it("un consultant ne modifie plus une mission close (titre, dates, motif) ; l'administration rouvre d'abord", async () => {
    const mission = await missionDeA();
    await a.client.from("missions").update({ etat: "terminee" }).eq("id", mission);
    for (const modification of [{ titre: "Nouveau titre" }, { date_debut: "2027-01-10" }, { motif_cloture: "Ajouté après coup" }]) {
      const r = await a.client.from("missions").update(modification).eq("id", mission);
      expect(r.error?.message ?? "", JSON.stringify(modification)).toContain("mission_close");
    }
    const enCours = await missionDeA();
    expect((await a.client.from("missions").update({ date_debut: "2027-01-10", titre: "Titre ajusté" }).eq("id", enCours)).error).toBeNull();
  });
});

describe("visibilité d'une mission pour le client", () => {
  let a: MembreDeTest;
  let b: MembreDeTest;

  beforeAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
    a = await creerMembre({ role: "consultant", nom: "Consultant A" });
    b = await creerMembre({ role: "consultant", nom: "Consultant B" });
  });

  afterAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
  });

  const journal = (mission: string) =>
    avecPostgresLocal(async (pg) =>
      (await pg.query("select details from public.journal_activite where entite_id = $1 and action = 'visibilite_client' order by id", [mission])).rows.map((r) => r.details),
    );

  it("visible_client vaut faux à la création", async () => {
    const { mission } = await creerMissionDeTest({ consultant: a.id });
    expect((await a.client.from("missions").select("visible_client").eq("id", mission).single()).data).toEqual({ visible_client: false });
  });

  it("le consultant de la mission la rend visible, même close ; l'autre consultant ne peut pas", async () => {
    const { mission } = await creerMissionDeTest({ consultant: a.id });
    const r = await a.client.from("missions").update({ visible_client: true }).eq("id", mission).select("visible_client");
    expect(r.error).toBeNull();
    expect(r.data).toEqual([{ visible_client: true }]);
    const close = (await creerMissionDeTest({ consultant: a.id, etat: "terminee" })).mission;
    const rc = await a.client.from("missions").update({ visible_client: true }).eq("id", close).select("visible_client");
    expect(rc.error).toBeNull();
    expect(rc.data).toEqual([{ visible_client: true }]);
    const rb = await b.client.from("missions").update({ visible_client: false }).eq("id", mission).select("id");
    expect(rb.data ?? []).toEqual([]);
  });

  it("chaque changement de visibilité est journalisé", async () => {
    const { mission } = await creerMissionDeTest({ consultant: a.id });
    await a.client.from("missions").update({ visible_client: true }).eq("id", mission);
    await a.client.from("missions").update({ visible_client: true }).eq("id", mission);
    await a.client.from("missions").update({ visible_client: false }).eq("id", mission);
    expect(await journal(mission)).toEqual([{ visible: true }, { visible: false }]);
  });
});
