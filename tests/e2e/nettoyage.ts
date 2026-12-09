import { loadEnvConfig } from "@next/env";
import { avecPostgresLocal } from "../db/client";
import { supprimerMembresDeTest } from "../db/comptes";

// Avant et après la suite : retire les demandes et les comptes de test (jamais pendant, les tests tournent en parallèle).
export default async function nettoyer() {
  loadEnvConfig(process.cwd());
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  try {
    await avecPostgresLocal((pg) => pg.query("delete from public.demandes where email like 'test-demande-%'"));
    await supprimerMembresDeTest();
  } catch {
    // Base injoignable : les tests de l'espace seront ignorés.
  }
}
