import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { avecPostgresLocal, clientAnonyme, DEMANDE_VALIDE } from "./client";
import { clientService, creerMembre, supprimerMembresDeTest } from "./comptes";
import { PREFIXE_DEMANDE } from "./fabriques";

const EMAIL = `${PREFIXE_DEMANDE}depot@exemple.org`;
const demande = { ...DEMANDE_VALIDE, email: EMAIL };
const deposer = (empreinte: string, champs: Record<string, unknown> = demande) =>
  clientService().rpc("deposer_demande", { p_empreinte: empreinte, p_demande: champs });
const vider = () =>
  avecPostgresLocal(async (pg) => {
    await pg.query("delete from public.essais_demande");
    await pg.query("delete from public.demandes where email = $1", [EMAIL]);
  });
const compter = async () =>
  (await avecPostgresLocal((pg) => pg.query("select count(*)::int as n from public.demandes where email = $1", [EMAIL]))).rows[0].n as number;

describe("dépôt d'une demande", () => {
  beforeAll(vider);
  afterAll(async () => {
    await vider();
    await supprimerMembresDeTest();
  });

  it("5 demandes par visiteur et par heure ; la sixième n'est pas enregistrée", async () => {
    for (let i = 0; i < 5; i++) expect((await deposer("test-a")).data).toBe(true);
    const sixieme = await deposer("test-a");
    expect(sixieme.error).toBeNull();
    expect(sixieme.data).toBe(false);
    expect(await compter()).toBe(5);
    expect((await deposer("test-b")).data).toBe(true);
    await vider();
  });

  it("ne laisse choisir ni le statut ni l'assignation", async () => {
    expect((await deposer("test-c", { ...demande, statut: "convertie", assignee_a: crypto.randomUUID() })).data).toBe(true);
    const { rows } = await avecPostgresLocal((pg) => pg.query("select statut, assignee_a from public.demandes where email = $1", [EMAIL]));
    expect(rows).toEqual([{ statut: "nouvelle", assignee_a: null }]);
    await vider();
  });

  it("refuse une demande sans consentement ou au pôle inconnu, sans compter l'essai", async () => {
    expect((await deposer("test-d", { ...demande, consentement: false })).error).not.toBeNull();
    expect((await deposer("test-d", { ...demande, consentement: undefined })).error).not.toBeNull();
    expect((await deposer("test-d", { ...demande, pole: "inconnu" })).error).not.toBeNull();
    const { rows } = await avecPostgresLocal((pg) => pg.query("select count(*)::int as n from public.essais_demande where empreinte = 'test-d'"));
    expect(rows[0].n).toBe(0);
  });

  it("100 demandes par heure au total, et empreintes de plus de 24 h effacées", async () => {
    await avecPostgresLocal((pg) => pg.query("insert into public.essais_demande (empreinte, cree_le) values ('test-vieux', now() - interval '25 hours')"));
    await avecPostgresLocal((pg) => pg.query("insert into public.essais_demande (empreinte) select 'test-masse-' || g from generate_series(1, 100) g"));
    expect((await deposer("test-e")).data).toBe(false);
    const { rows } = await avecPostgresLocal((pg) => pg.query("select count(*)::int as n from public.essais_demande where empreinte = 'test-vieux'"));
    expect(rows[0].n).toBe(0);
    await vider();
  });

  it("ni le public ni un membre ne contournent la limite", async () => {
    const consultant = await creerMembre({ role: "consultant" });
    for (const client of [clientAnonyme(), consultant.client]) {
      expect((await client.rpc("deposer_demande", { p_empreinte: "x", p_demande: demande })).error).not.toBeNull();
      expect((await client.from("demandes").insert(demande)).error).not.toBeNull();
      const lecture = await client.from("essais_demande").select("id");
      expect(lecture.error !== null || (lecture.data ?? []).length === 0).toBe(true);
    }
    expect(await compter()).toBe(0);
  });
});
