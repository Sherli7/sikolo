import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { avecPostgresLocal, clientAnonyme } from "./client";
import { echapperMotif } from "@/lib/espace/comptes";
import { clientService, creerMembre, supprimerMembresDeTest, type MembreDeTest } from "./comptes";

describe("profils, droits et journal", () => {
  let adminA: MembreDeTest;
  let adminB: MembreDeTest;
  let consultant: MembreDeTest;

  beforeAll(async () => {
    await supprimerMembresDeTest();
    adminA = await creerMembre({ role: "admin", nom: "Admin A" });
    adminB = await creerMembre({ role: "admin", nom: "Admin B" });
    consultant = await creerMembre({ role: "consultant", nom: "Consultant C" });
  });

  afterAll(async () => {
    await supprimerMembresDeTest();
  });

  it("un consultant lit les profils de l'équipe et modifie son nom, pas son rôle", async () => {
    const { data } = await consultant.client.from("profils").select("id, nom, role");
    expect(data?.map((p) => p.id)).toEqual(expect.arrayContaining([adminA.id, adminB.id, consultant.id]));

    const nom = await consultant.client.from("profils").update({ nom: "Consultant renommé" }).eq("id", consultant.id).select("nom");
    expect(nom.error).toBeNull();
    expect(nom.data?.[0]?.nom).toBe("Consultant renommé");

    const role = await consultant.client.from("profils").update({ role: "admin" }).eq("id", consultant.id);
    expect(role.error).not.toBeNull();
  });

  it("un consultant ne modifie pas le profil d'un autre", async () => {
    const { data } = await consultant.client.from("profils").update({ nom: "Piratée" }).eq("id", adminA.id).select("id");
    expect(data ?? []).toHaveLength(0);
  });

  it("un administrateur désactive un consultant ; le journal n'en garde aucune donnée personnelle", async () => {
    const cible = await creerMembre({ role: "consultant", nom: "À désactiver" });
    const res = await adminA.client.from("profils").update({ actif: false }).eq("id", cible.id);
    expect(res.error).toBeNull();

    const { data: lignes } = await adminA.client
      .from("journal_activite")
      .select("acteur_id, action, portee, details")
      .eq("entite_id", cible.id)
      .eq("action", "desactivation");
    expect(lignes).toHaveLength(1);
    expect(lignes?.[0]?.acteur_id).toBe(adminA.id);
    expect(lignes?.[0]?.portee).toBe("admin");
    const details = JSON.stringify(lignes?.[0]?.details ?? {});
    expect(details).not.toContain(cible.email);
    expect(details).not.toContain("À désactiver");
  });

  it("un compte désactivé, même avec un jeton encore valide, ne lit plus rien", async () => {
    const parti = await creerMembre({ role: "consultant", nom: "Parti" });
    await adminA.client.from("profils").update({ actif: false }).eq("id", parti.id);
    const { data: estEquipe } = await parti.client.rpc("est_equipe");
    expect(estEquipe).toBe(false);
    const { data } = await parti.client.from("profils").select("id");
    expect(data ?? []).toHaveLength(0);
  });

  it("un administrateur ne peut ni se désactiver ni se retirer le rôle", async () => {
    const desactiver = await adminA.client.from("profils").update({ actif: false }).eq("id", adminA.id);
    expect(desactiver.error?.message).toContain("soi_meme");
    const retrograder = await adminA.client.from("profils").update({ role: "consultant" }).eq("id", adminA.id);
    expect(retrograder.error?.message).toContain("soi_meme");
  });

  it("un administrateur en rétrograde un autre ; celui-ci perd aussitôt ses droits", async () => {
    const res = await adminA.client.from("profils").update({ role: "consultant" }).eq("id", adminB.id);
    expect(res.error).toBeNull();
    const tentative = await adminB.client.from("profils").update({ role: "consultant" }).eq("id", adminA.id).select("id");
    expect(tentative.data ?? []).toHaveLength(0);
    const { data: roleA } = await adminA.client.from("profils").select("role").eq("id", adminA.id).single();
    expect(roleA?.role).toBe("admin");
    const { data: estAdmin } = await adminB.client.rpc("est_admin");
    expect(estAdmin).toBe(false);
  });

  it("il reste toujours au moins un administrateur actif", async () => {
    await avecPostgresLocal(async (pg) => {
      await pg.query("begin");
      try {
        await expect(pg.query("update public.profils set actif = false where role = 'admin'")).rejects.toThrow(/dernier_admin/);
      } finally {
        await pg.query("rollback");
      }
    });
  });

  it("deux mises à jour de profils simultanées passent l'une après l'autre (garde du dernier administrateur)", async () => {
    await avecPostgresLocal((t1) =>
      avecPostgresLocal(async (t2) => {
        await t1.query("begin");
        await t2.query("begin");
        try {
          await t1.query("update public.profils set nom = nom where id = $1", [adminA.id]);
          await t2.query("set local statement_timeout = 500");
          await expect(t2.query("update public.profils set nom = nom where id = $1", [adminB.id])).rejects.toThrow(/statement timeout/);
        } finally {
          await t2.query("rollback");
          await t1.query("rollback");
        }
      }),
    );
  });

  it("personne ne lit les profils ni le journal sans être de l'équipe", async () => {
    const anon = clientAnonyme();
    const profils = await anon.from("profils").select("id");
    expect(profils.data ?? []).toHaveLength(0);
    const journal = await anon.from("journal_activite").select("id");
    expect(journal.data ?? []).toHaveLength(0);
  });

  it("le journal ne peut être ni écrit, ni modifié, ni effacé, même par un administrateur", async () => {
    const insertion = await adminA.client
      .from("journal_activite")
      .insert({ entite: "profil", entite_id: adminA.id, action: "faux", portee: "admin" });
    expect(insertion.error).not.toBeNull();

    const { data: avant } = await adminA.client.from("journal_activite").select("id, action").limit(1);
    expect(avant?.length).toBe(1);
    const id = avant![0]!.id;
    await adminA.client.from("journal_activite").update({ action: "falsifiee" }).eq("id", id);
    await adminA.client.from("journal_activite").delete().eq("id", id);
    const { data: apres } = await adminA.client.from("journal_activite").select("id, action").eq("id", id);
    expect(apres?.[0]?.action).toBe(avant![0]!.action);

    const appel = await adminA.client.rpc("journaliser", {
      p_entite: "profil",
      p_entite_id: adminA.id,
      p_action: "faux",
      p_portee: "admin",
      p_portee_id: null,
      p_details: {},
    });
    expect(appel.error).not.toBeNull();
  });
});

describe("recherche d'une adresse existante (invitation), par PostgREST", () => {
  it("une adresse avec « _ » est retrouvée, sans casse ; le « _ » échappé ne vaut plus n'importe quel caractère", async () => {
    const m = await creerMembre({ role: "consultant", nom: "Prénom Nom" });
    const adresse = m.email.replace("@", "-prenom_nom@");
    await avecPostgresLocal((pg) => pg.query("update public.profils set email = $1 where id = $2", [adresse, m.id]));
    const chercher = async (motif: string) => (await clientService().from("profils").select("id").ilike("email", motif)).data ?? [];

    expect(await chercher(echapperMotif(adresse.toUpperCase()))).toEqual([{ id: m.id }]);
    const voisine = adresse.replace("prenom_nom", "prenomxnom");
    // Sans échappement, « prenom_nom » retrouverait aussi « prenomxnom » : l'échappement l'empêche.
    await avecPostgresLocal((pg) => pg.query("update public.profils set email = $1 where id = $2", [voisine, m.id]));
    expect(await chercher(adresse)).toEqual([{ id: m.id }]);
    expect(await chercher(echapperMotif(adresse))).toEqual([]);
  });
});
