import { loadEnvConfig } from "@next/env";
import { supprimerMembresDeTest } from "../db/comptes";

// Avant et après la suite : retire les comptes de test (jamais pendant, les tests tournent en parallèle).
export default async function nettoyer() {
  loadEnvConfig(process.cwd());
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  try {
    await supprimerMembresDeTest();
  } catch {
    // Base injoignable : les tests de l'espace seront ignorés.
  }
}
