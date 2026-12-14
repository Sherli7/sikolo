import { createClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { avecPostgresLocal, clientAnonyme } from "./client";
import { creerMembre, supprimerMembresDeTest } from "./comptes";

function clientService() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
}
const essayer = async (empreinte: string) => {
  const { data, error } = await clientService().rpc("enregistrer_essai_diagnostic", { p_empreinte: empreinte });
  expect(error).toBeNull();
  return data as boolean;
};
const vider = () => avecPostgresLocal((pg) => pg.query("delete from public.essais_diagnostic"));

describe("limite des essais du diagnostic express", () => {
  beforeAll(vider);
  afterAll(async () => {
    await vider();
    await supprimerMembresDeTest();
  });

  it("5 analyses par empreinte et par heure", async () => {
    for (let i = 0; i < 5; i++) expect(await essayer("test-a")).toBe(true);
    expect(await essayer("test-a")).toBe(false);
    expect(await essayer("test-b")).toBe(true);
  });

  it("efface les essais de plus de 24 h", async () => {
    await avecPostgresLocal((pg) => pg.query("insert into public.essais_diagnostic (empreinte, cree_le) values ('test-vieux', now() - interval '25 hours')"));
    await essayer("test-c");
    const { rows } = await avecPostgresLocal((pg) => pg.query("select count(*)::int as n from public.essais_diagnostic where empreinte = 'test-vieux'"));
    expect(rows[0].n).toBe(0);
  });

  it("200 analyses par heure au total", async () => {
    await vider();
    await avecPostgresLocal((pg) =>
      pg.query("insert into public.essais_diagnostic (empreinte) select 'test-masse-' || g from generate_series(1, 200) g"),
    );
    expect(await essayer("test-nouveau")).toBe(false);
    await vider();
  });

  it("ni le public ni un membre ne peuvent appeler la fonction ou lire la table", async () => {
    const consultant = await creerMembre({ role: "consultant" });
    for (const client of [clientAnonyme(), consultant.client]) {
      expect((await client.rpc("enregistrer_essai_diagnostic", { p_empreinte: "test-x" })).error).not.toBeNull();
      const lecture = await client.from("essais_diagnostic").select("id");
      expect(lecture.error !== null || (lecture.data ?? []).length === 0).toBe(true);
    }
  });
});
