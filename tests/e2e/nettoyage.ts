import { loadEnvConfig } from "@next/env";
import { supprimerDonneesDeTest } from "../db/fabriques";
import { supprimerMembresDeTest } from "../db/comptes";
import { avecPostgresLocal } from "../db/client";

// Avant et après la suite : retire les demandes, les comptes et les essais de diagnostic de test (jamais pendant, les tests tournent en parallèle).
export default async function nettoyer() {
  loadEnvConfig(process.cwd());
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return;
  try {
    await supprimerDonneesDeTest();
    await supprimerMembresDeTest();
    // Diagnostic express : les analyses des tests ne doivent pas épuiser la limite par visiteur.
    await avecPostgresLocal((pg) => pg.query("delete from public.essais_diagnostic"));
    // Formulaire de contact : même limite, même remise à zéro.
    await avecPostgresLocal((pg) => pg.query("delete from public.essais_demande"));
  } catch {
    // Base injoignable : les tests de l'espace seront ignorés.
  }
}
