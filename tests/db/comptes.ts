import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { avecPostgresLocal } from "./client";

export type RoleMembre = "admin" | "consultant" | "client";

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
export async function creerMembre(opts: { role: RoleMembre; institution?: string; actif?: boolean; nom?: string }): Promise<MembreDeTest> {
  if ((opts.role === "client") !== !!opts.institution) throw new Error("Un compte client de test exige une institution, et seulement lui.");
  const { url, anon } = variables();
  const email = `${PREFIXE}${opts.role}-${randomUUID().slice(0, 8)}@exemple.org`;
  const motDePasse = `Mdp-${randomUUID()}`;
  const { data, error } = await clientService().auth.admin.createUser({ email, password: motDePasse, email_confirm: true });
  if (error || !data.user) throw error ?? new Error("Création du compte impossible");
  const id = data.user.id;
  await avecPostgresLocal((pg) =>
    pg.query("insert into public.profils (id, nom, email, role, actif, institution_id) values ($1, $2, $3, $4, $5, $6)", [
      id,
      opts.nom ?? `Membre ${opts.role}`,
      email,
      opts.role,
      opts.actif ?? true,
      opts.institution ?? null,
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
    // Références vers les comptes de test dans les tables des lots suivants (si elles existent déjà).
    const motif = `${PREFIXE}%`;
    const ids = "(select id from public.profils where email like $1)";
    const existe = async (table: string) =>
      (await pg.query("select to_regclass($1) is not null as ok", [`public.${table}`])).rows[0].ok as boolean;
    if (await existe("notes_internes")) await pg.query(`delete from public.notes_internes where auteur_id in ${ids}`, [motif]);
    if (await existe("observations")) await pg.query(`delete from public.observations where auteur_id in ${ids}`, [motif]);
    if (await existe("missions")) {
      await pg.query("alter table public.missions disable trigger user");
      try {
        await pg.query(`update public.missions set consultant_id = null where consultant_id in ${ids}`, [motif]);
      } finally {
        await pg.query("alter table public.missions enable trigger user");
      }
    }
    await pg.query("alter table public.demandes disable trigger user");
    try {
      if ((await pg.query("select 1 from information_schema.columns where table_name = 'demandes' and column_name = 'assignee_a'")).rowCount) {
        await pg.query(`update public.demandes set assignee_a = null where assignee_a in ${ids}`, [motif]);
      }
    } finally {
      await pg.query("alter table public.demandes enable trigger user");
    }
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
