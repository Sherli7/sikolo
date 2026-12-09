import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { avecPostgresLocal, DEMANDE_VALIDE } from "./client";
import { creerMembre, supprimerMembresDeTest, type MembreDeTest } from "./comptes";

const PREFIXE_DEMANDE = "test-demande-";

/** Insère une demande directement (connexion d'administration), assignée ou non. */
async function creerDemande(opts: { assignee?: string; statut?: string; statutLe?: string } = {}): Promise<string> {
  return avecPostgresLocal(async (pg) => {
    const r = await pg.query(
      `insert into public.demandes (institution, nom, fonction, email, telephone, besoin, pole, consentement, statut, assignee_a, statut_le)
       values ($1, $2, $3, $4, $5, $6, $7, true, $8, $9, coalesce($10::timestamptz, now())) returning id`,
      [
        DEMANDE_VALIDE.institution,
        DEMANDE_VALIDE.nom,
        DEMANDE_VALIDE.fonction,
        `${PREFIXE_DEMANDE}${Math.random().toString(36).slice(2, 8)}@exemple.org`,
        DEMANDE_VALIDE.telephone,
        DEMANDE_VALIDE.besoin,
        DEMANDE_VALIDE.pole,
        opts.statut ?? "nouvelle",
        opts.assignee ?? null,
        opts.statutLe ?? null,
      ],
    );
    return r.rows[0].id as string;
  });
}

async function supprimerDemandesDeTest() {
  await avecPostgresLocal((pg) => pg.query("delete from public.demandes where email like $1", [`${PREFIXE_DEMANDE}%`]));
}

describe("demandes : périmètre, transitions, notes, purge", () => {
  let admin: MembreDeTest;
  let a: MembreDeTest;
  let b: MembreDeTest;
  let demandeA: string;

  beforeAll(async () => {
    await supprimerDemandesDeTest();
    await supprimerMembresDeTest();
    admin = await creerMembre({ role: "admin" });
    a = await creerMembre({ role: "consultant", nom: "Consultant A" });
    b = await creerMembre({ role: "consultant", nom: "Consultant B" });
    demandeA = await creerDemande({ assignee: a.id });
  });

  afterAll(async () => {
    await supprimerDemandesDeTest();
    await supprimerMembresDeTest();
  });

  it("le consultant A voit sa demande, B ne la voit pas (table, tableau de bord, notes, journal)", async () => {
    const vueA = await a.client.from("demandes").select("id").eq("id", demandeA);
    expect(vueA.data).toHaveLength(1);
    const vueB = await b.client.from("demandes").select("id").eq("id", demandeA);
    expect(vueB.data ?? []).toHaveLength(0);

    const note = await a.client.from("notes_internes").insert({ demande_id: demandeA, contenu: "Premier échange prévu." }).select("id").single();
    expect(note.error).toBeNull();
    await a.client.from("demandes").update({ statut: "en_qualification" }).eq("id", demandeA);

    const notesB = await b.client.from("notes_internes").select("id").eq("demande_id", demandeA);
    expect(notesB.data ?? []).toHaveLength(0);
    const journalB = await b.client.from("journal_activite").select("id").eq("portee_id", demandeA);
    expect(journalB.data ?? []).toHaveLength(0);
    const journalA = await a.client.from("journal_activite").select("action").eq("portee_id", demandeA);
    expect(journalA.data?.map((l) => l.action)).toEqual(expect.arrayContaining(["creation_note", "changement_statut"]));

    const tbB = await b.client.rpc("tableau_de_bord");
    expect(tbB.error).toBeNull();
    const d = tbB.data.demandes as Record<string, number>;
    expect(d.nouvelle + d.en_qualification + d.convertie + d.sans_suite).toBe(0);
    const tbA = await a.client.rpc("tableau_de_bord");
    expect(tbA.data.demandes.en_qualification).toBe(1);
  });

  it("transitions permises ; statut_le change à chaque fois", async () => {
    const id = await creerDemande({ assignee: a.id });
    const lire = async () => (await a.client.from("demandes").select("statut, statut_le").eq("id", id).single()).data!;
    let avant = (await lire()).statut_le;
    for (const statut of ["en_qualification", "sans_suite", "en_qualification"]) {
      const r = await a.client.from("demandes").update({ statut }).eq("id", id).select("statut, statut_le").single();
      expect(r.error).toBeNull();
      expect(r.data?.statut).toBe(statut);
      expect(r.data?.statut_le).not.toBe(avant);
      avant = r.data!.statut_le;
    }
  });

  it("transitions interdites et assignation réservée à l'administrateur", async () => {
    const id = await creerDemande({ assignee: a.id, statut: "en_qualification" });
    for (const statut of ["nouvelle", "convertie"]) {
      const r = await a.client.from("demandes").update({ statut }).eq("id", id);
      expect(r.error?.message).toContain("transition_interdite");
    }
    const parAdmin = await admin.client.from("demandes").update({ statut: "convertie" }).eq("id", id);
    expect(parAdmin.error?.message).toContain("transition_interdite");

    const reassigner = await a.client.from("demandes").update({ assignee_a: b.id }).eq("id", id);
    expect(reassigner.error?.message).toContain("reserve_admin");
    const parAdmin2 = await admin.client.from("demandes").update({ assignee_a: b.id }).eq("id", id).select("assignee_a").single();
    expect(parAdmin2.data?.assignee_a).toBe(b.id);
    const vueA = await a.client.from("demandes").select("id").eq("id", id);
    expect(vueA.data ?? []).toHaveLength(0);
  });

  it("purge : seule une demande sans suite se supprime ; ses notes disparaissent, le journal garde une trace anonyme", async () => {
    const enCours = await creerDemande({ statut: "en_qualification" });
    const refus = await admin.client.from("demandes").delete().eq("id", enCours).select("id");
    expect(refus.data ?? []).toHaveLength(0);

    const sansSuite = await creerDemande({ statut: "sans_suite", statutLe: "2025-01-01T00:00:00Z" });
    await admin.client.from("notes_internes").insert({ demande_id: sansSuite, contenu: "Contact : Personne Test, test@exemple.org" });
    const r = await admin.client.from("demandes").delete().eq("id", sansSuite).select("id");
    expect(r.data).toHaveLength(1);

    const notes = await avecPostgresLocal((pg) => pg.query("select count(*)::int as n from public.notes_internes where demande_id = $1", [sansSuite]));
    expect(notes.rows[0].n).toBe(0);
    const { data: trace } = await admin.client.from("journal_activite").select("action, details").eq("entite_id", sansSuite).eq("action", "suppression");
    expect(trace).toHaveLength(1);
    expect(JSON.stringify(trace)).not.toMatch(/Personne Test|@exemple\.org/);
  });

  it("chacun ne modifie que ses propres notes", async () => {
    const noteAdmin = await admin.client.from("notes_internes").insert({ demande_id: demandeA, contenu: "Note de l'administration." }).select("id").single();
    const tentative = await a.client.from("notes_internes").update({ contenu: "Modifiée" }).eq("id", noteAdmin.data!.id).select("id");
    expect(tentative.data ?? []).toHaveLength(0);

    const noteA = await a.client.from("notes_internes").insert({ demande_id: demandeA, contenu: "Ma note." }).select("id").single();
    const maj = await a.client.from("notes_internes").update({ contenu: "Ma note corrigée." }).eq("id", noteA.data!.id).select("contenu").single();
    expect(maj.data?.contenu).toBe("Ma note corrigée.");
  });

  it("le public dépose toujours une demande, sans pouvoir la lire", async () => {
    const { clientAnonyme } = await import("./client");
    const anon = clientAnonyme();
    const r = await anon.from("demandes").insert({ ...DEMANDE_VALIDE, email: `${PREFIXE_DEMANDE}public@exemple.org` });
    expect(r.error).toBeNull();
    const lecture = await anon.from("demandes").select("id");
    expect(lecture.data ?? []).toHaveLength(0);
  });
});
