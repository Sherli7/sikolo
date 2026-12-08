import { createClient } from "@supabase/supabase-js";
import { Client } from "pg";

export function clientAnonyme() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const cle = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !cle) throw new Error("NEXT_PUBLIC_SUPABASE_URL et NEXT_PUBLIC_SUPABASE_ANON_KEY doivent être définis (.env.local).");
  return createClient(url, cle, { auth: { persistSession: false } });
}

// Connexion d'administration à la base LOCALE, réservée aux tests (jamais utilisée dans src/).
export async function avecPostgresLocal<T>(fn: (pg: Client) => Promise<T>): Promise<T> {
  const pg = new Client({
    connectionString: process.env.SUPABASE_DB_URL_LOCAL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres",
  });
  await pg.connect();
  try {
    return await fn(pg);
  } finally {
    await pg.end();
  }
}

export const DEMANDE_VALIDE = {
  institution: "Institut de test",
  nom: "Personne Test",
  fonction: "Chargée de communication",
  email: "test@exemple.org",
  telephone: "+237 600 00 00 00",
  besoin: "Nous souhaitons faire le point sur notre site et nos réseaux.",
  pole: "audit",
  consentement: true,
};
