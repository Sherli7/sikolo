import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { avecPostgresLocal } from "./client";

export type RoleMembre = "admin" | "consultant";

export type MembreDeTest = {
  id: string;
  email: string;
  motDePasse: string;
  client: SupabaseClient;
};

const PREFIXE = "test-membre-";

function variables() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) {
    throw new Error("NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY et SUPABASE_SERVICE_ROLE_KEY doivent être définis (.env.local).");
  }
  return { url, anon, service };
}

export function clientService(): SupabaseClient {
  const { url, service } = variables();
  return createClient(url, service, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** Crée un compte Auth confirmé, son profil, et renvoie un client connecté avec ce compte (RLS appliquée). */
export async function creerMembre(opts: { role: RoleMembre; actif?: boolean; nom?: string }): Promise<MembreDeTest> {
  const { url, anon } = variables();
  const email = `${PREFIXE}${opts.role}-${randomUUID().slice(0, 8)}@exemple.org`;
  const motDePasse = `Mdp-${randomUUID()}`;
  const { data, error } = await clientService().auth.admin.createUser({ email, password: motDePasse, email_confirm: true });
  if (error || !data.user) throw error ?? new Error("Création du compte impossible");
  const id = data.user.id;
  await avecPostgresLocal((pg) =>
    pg.query("insert into public.profils (id, nom, email, role, actif) values ($1, $2, $3, $4, $5)", [
      id,
      opts.nom ?? `Membre ${opts.role}`,
      email,
      opts.role,
      opts.actif ?? true,
    ]),
  );
  const client = createClient(url, anon, { auth: { persistSession: false, autoRefreshToken: false } });
  const connexion = await client.auth.signInWithPassword({ email, password: motDePasse });
  if (connexion.error) throw connexion.error;
  return { id, email, motDePasse, client };
}

/** Supprime tous les comptes créés par creerMembre (profils puis comptes Auth). */
export async function supprimerMembresDeTest(): Promise<void> {
  await avecPostgresLocal(async (pg) => {
    await pg.query("alter table public.profils disable trigger user");
    try {
      await pg.query("update public.profils set invite_par = null where email like $1", [`${PREFIXE}%`]);
      await pg.query("delete from public.profils where email like $1", [`${PREFIXE}%`]);
    } finally {
      await pg.query("alter table public.profils enable trigger user");
    }
    await pg.query("delete from auth.users where email like $1", [`${PREFIXE}%`]);
  });
}
