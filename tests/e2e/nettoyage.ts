import { loadEnvConfig } from "@next/env";
import { supprimerDonneesDeTest } from "../db/fabriques";
import { supprimerMembresDeTest } from "../db/comptes";

// Avant et après la suite : retire les demandes et les comptes de test (jamais pendant, les tests tournent en parallèle).
export default async function nettoyer() {
  loadEnvConfig(process.cwd());
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  try {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
  } catch {
    // Base injoignable : les tests de l'espace seront ignorés.
  }
}
