import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ refresh: vi.fn() }));
const insert = vi.fn();
vi.mock("@/lib/supabase/serveur", () => ({ clientServeur: async () => ({ from: () => ({ insert }) }) }));
vi.mock("@/lib/espace/session", () => ({ exigerMembre: vi.fn(async () => ({ id: "x", role: "consultant" })), exigerAdmin: vi.fn() }));

import { mettreADisposition } from "@/lib/audit/actions-rapport";

describe("mettreADisposition", () => {
  it("deux demandes simultanées : la seconde, refusée par la clé unique, vaut succès", async () => {
    insert.mockResolvedValueOnce({ error: { code: "23505", message: 'duplicate key value violates unique constraint "rapports_client_pkey"' } });
    const f = new FormData();
    f.set("rapport_id", "22222222-2222-4222-8222-222222222222");
    expect(await mettreADisposition({ statut: "repos" }, f)).toEqual({ statut: "succes", message: "disponible" });
  });
});
