import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { avecPostgresLocal } from "./client";
import { creerMembre, supprimerMembresDeTest, type MembreDeTest } from "./comptes";
import { creerMissionDeTest, supprimerDonneesDeTest } from "./fabriques";

describe("comptes client", () => {
  let admin: MembreDeTest;
  let consultant: MembreDeTest;
  let client: MembreDeTest;
  let inst: string;

  beforeAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
    admin = await creerMembre({ role: "admin" });
    consultant = await creerMembre({ role: "consultant" });
    inst = (await creerMissionDeTest({ consultant: consultant.id })).institution;
    client = await creerMembre({ role: "client", institution: inst, nom: "Directrice cliente" });
  });

  afterAll(async () => {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
  });

  it("un profil client exige une institution, un membre de l'équipe n'en a pas", async () => {
    await avecPostgresLocal(async (pg) => {
      const sans = randomUUID();
      await expect(pg.query("insert into public.profils (id, nom, email, role, institution_id) values ($1, 'X', 'x@exemple.org', 'consultant', $2)", [sans, inst])).rejects.toThrow(
        /profils_institution_client/,
      );
      await expect(pg.query("insert into public.profils (id, nom, email, role) values ($1, 'X', 'x@exemple.org', 'client')", [sans])).rejects.toThrow(/profils_institution_client/);
    });
  });

  it("l'admin ne change ni le rôle d'un client ni son institution", async () => {
    const r1 = await admin.client.from("profils").update({ role: "consultant" }).eq("id", client.id);
    expect(r1.error?.message).toContain("champ_protege");
    const r2 = await admin.client.from("profils").update({ role: "client" }).eq("id", consultant.id);
    expect(r2.error?.message).toContain("champ_protege");
    const autre = (await creerMissionDeTest({ consultant: consultant.id })).institution;
    // Pas de droit sur la colonne : la requête est refusée avant même le déclencheur.
    const r4 = await admin.client.from("profils").update({ institution_id: autre } as never).eq("id", client.id);
    expect(r4.error).not.toBeNull();
    expect((await admin.client.from("profils").select("role, institution_id").eq("id", client.id).single()).data).toEqual({ role: "client", institution_id: inst });
  });

  it("un consultant ne voit aucun compte client ; l'admin les voit avec leur institution", async () => {
    expect((await consultant.client.from("profils").select("id").eq("id", client.id)).data).toEqual([]);
    expect((await admin.client.from("profils").select("id, institution_id").eq("id", client.id).single()).data).toEqual({ id: client.id, institution_id: inst });
  });

  it("un client ne lit aucun profil, pas même le sien", async () => {
    expect((await client.client.from("profils").select("id")).data ?? []).toEqual([]);
  });

  it("l'invitation d'un client est journalisée avec le rôle client", async () => {
    const r = await avecPostgresLocal((pg) =>
      pg.query("select details->>'role' as role from public.journal_activite where entite = 'profil' and action = 'invitation' and entite_id = $1", [client.id]),
    );
    expect(r.rows).toEqual([{ role: "client" }]);
  });
});
