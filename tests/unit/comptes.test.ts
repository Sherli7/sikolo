import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { echapperMotif, inviterMembre } from "@/lib/espace/comptes";

type Simulation = {
  invitation?: { data: { user: { id: string } | null }; error: { code?: string; status?: number } | null };
  insertion?: { error: { code?: string } | null };
  profilExistant?: boolean;
  institutionExistante?: boolean;
};

function clientSimule(s: Simulation) {
  const inviteUserByEmail = vi.fn(async () => s.invitation ?? { data: { user: { id: "u-1" } }, error: null });
  const deleteUser = vi.fn(async () => ({ data: null, error: null }));
  const insert = vi.fn(async () => s.insertion ?? { error: null });
  const maybeSingle = vi.fn(async () => ({ data: s.profilExistant ? { id: "u-0" } : null, error: null }));
  const ilike = vi.fn(() => ({ maybeSingle }));
  const institution = vi.fn(async () => ({ data: s.institutionExistante === false ? null : { id: "i-1" }, error: null }));
  const eq = vi.fn(() => ({ maybeSingle: institution }));
  const select = vi.fn(() => ({ ilike, eq }));
  const from = vi.fn(() => ({ insert, select }));
  const admin = { auth: { admin: { inviteUserByEmail, deleteUser } }, from } as unknown as SupabaseClient;
  return { admin, inviteUserByEmail, deleteUser, insert, from, ilike };
}

const ENTREE = { nom: "Consultante Test", email: "c@exemple.org", role: "consultant" as const };

describe("inviterMembre", () => {
  it("invite avec un lien vers /espace/auth/confirmer et crée le profil", async () => {
    const c = clientSimule({});
    const r = await inviterMembre(ENTREE, "admin-1", { admin: c.admin });
    expect(r).toEqual({ ok: true });
    expect(c.inviteUserByEmail).toHaveBeenCalledWith("c@exemple.org", {
      redirectTo: expect.stringMatching(/\/espace\/auth\/confirmer$/),
    });
    expect(c.from).toHaveBeenCalledWith("profils");
    expect(c.insert).toHaveBeenCalledWith({
      id: "u-1",
      nom: "Consultante Test",
      email: "c@exemple.org",
      role: "consultant",
      invite_par: "admin-1",
      institution_id: null,
    });
  });

  it("un compte client est créé avec son institution", async () => {
    const c = clientSimule({});
    const inst = "6f1c2b9e-2a43-4c1e-9b7a-1f0d3e5a7c21";
    expect(await inviterMembre({ nom: "Directrice X", email: "x@exemple.org", role: "client", institution_id: inst }, "admin-1", { admin: c.admin })).toEqual({ ok: true });
    expect(c.insert).toHaveBeenCalledWith(expect.objectContaining({ role: "client", institution_id: inst }));
  });

  it("si l'institution n'existe pas, aucune invitation n'est envoyée", async () => {
    const c = clientSimule({ institutionExistante: false });
    const r = await inviterMembre({ nom: "Directrice X", email: "x@exemple.org", role: "client", institution_id: "6f1c2b9e-2a43-4c1e-9b7a-1f0d3e5a7c21" }, null, { admin: c.admin });
    expect(r).toEqual({ ok: false, erreur: "institution" });
    expect(c.inviteUserByEmail).not.toHaveBeenCalled();
  });

  it("si l'institution est refusée à l'enregistrement du profil, le compte Auth est supprimé", async () => {
    const c = clientSimule({ insertion: { error: { code: "23503" } } });
    const r = await inviterMembre({ nom: "Directrice X", email: "x@exemple.org", role: "client", institution_id: "6f1c2b9e-2a43-4c1e-9b7a-1f0d3e5a7c21" }, null, { admin: c.admin });
    expect(r).toEqual({ ok: false, erreur: "envoi" });
    expect(c.deleteUser).toHaveBeenCalledWith("u-1");
  });

  it("la recherche d'un profil existant traite % et _ comme des caractères ordinaires", async () => {
    expect(echapperMotif("a_b%c\\d@x.org")).toBe("a\\_b\\%c\\\\d@x.org");
    const c = clientSimule({});
    await inviterMembre({ ...ENTREE, email: "prenom_nom@exemple.org" }, "admin-1", { admin: c.admin });
    expect(c.ilike).toHaveBeenCalledWith("email", "prenom\\_nom@exemple.org");
  });

  it("refuse une adresse déjà présente", async () => {
    const c = clientSimule({ invitation: { data: { user: null }, error: { code: "email_exists", status: 422 } } });
    expect(await inviterMembre(ENTREE, "admin-1", { admin: c.admin })).toEqual({ ok: false, erreur: "deja_membre" });
    expect(c.insert).not.toHaveBeenCalled();
  });

  it("une adresse qui a déjà un profil (invitation en attente comprise) n'est ni réinvitée ni supprimée", async () => {
    const c = clientSimule({ profilExistant: true });
    expect(await inviterMembre(ENTREE, "admin-1", { admin: c.admin })).toEqual({ ok: false, erreur: "deja_membre" });
    expect(c.inviteUserByEmail).not.toHaveBeenCalled();
    expect(c.deleteUser).not.toHaveBeenCalled();
  });

  it("supprime le compte créé si le profil ne peut pas être enregistré", async () => {
    const c = clientSimule({ insertion: { error: { code: "23505" } } });
    expect(await inviterMembre(ENTREE, null, { admin: c.admin })).toEqual({ ok: false, erreur: "envoi" });
    expect(c.deleteUser).toHaveBeenCalledWith("u-1");
  });

  it("signale un échec d'envoi", async () => {
    const c = clientSimule({ invitation: { data: { user: null }, error: { code: "unexpected_failure", status: 500 } } });
    expect(await inviterMembre(ENTREE, null, { admin: c.admin })).toEqual({ ok: false, erreur: "envoi" });
  });
});
