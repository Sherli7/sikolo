import { describe, expect, it, vi } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { inviterMembre } from "@/lib/espace/comptes";

type Simulation = {
  invitation?: { data: { user: { id: string } | null }; error: { code?: string; status?: number } | null };
  insertion?: { error: { code?: string } | null };
  profilExistant?: boolean;
};

function clientSimule(s: Simulation) {
  const inviteUserByEmail = vi.fn(async () => s.invitation ?? { data: { user: { id: "u-1" } }, error: null });
  const deleteUser = vi.fn(async () => ({ data: null, error: null }));
  const insert = vi.fn(async () => s.insertion ?? { error: null });
  const maybeSingle = vi.fn(async () => ({ data: s.profilExistant ? { id: "u-0" } : null, error: null }));
  const ilike = vi.fn(() => ({ maybeSingle }));
  const select = vi.fn(() => ({ ilike }));
  const from = vi.fn(() => ({ insert, select }));
  const admin = { auth: { admin: { inviteUserByEmail, deleteUser } }, from } as unknown as SupabaseClient;
  return { admin, inviteUserByEmail, deleteUser, insert, from };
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
    });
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
