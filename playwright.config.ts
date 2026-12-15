import { loadEnvConfig } from "@next/env";
import { defineConfig, devices } from "@playwright/test";

// Charge .env.local comme le fait `next start`, pour que les tests voient la même configuration.
loadEnvConfig(process.cwd());

const PORT = 3200;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  // Poste partagé avec d'autres conteneurs : peu de navigateurs à la fois, délais plus longs.
  workers: 2,
  timeout: 60_000,
  reporter: [["list"]],
  // Poste chargé (autres conteneurs Docker) : attentes plus longues que les 5 s par défaut.
  expect: { timeout: 15_000 },
  // Comptes de test de l'espace agence : retirés avant et après la suite.
  globalSetup: "./tests/e2e/nettoyage.ts",
  globalTeardown: "./tests/e2e/nettoyage.ts",
  use: { baseURL: `http://localhost:${PORT}`, locale: "fr-FR" },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] }, testIgnore: /parametres\.spec\.ts/ },
    // Change des réglages partagés du site public (tarifs, coordonnées) : seul, après les autres.
    { name: "parametres", use: { ...devices["Desktop Chrome"] }, testMatch: /parametres\.spec\.ts/, dependencies: ["chromium"] },
  ],
  webServer: [
    {
      // Teste le build de production, comme en ligne.
      command: `npm run build && npx next start -p ${PORT}`,
      url: `http://localhost:${PORT}`,
      timeout: 240_000,
      reuseExistingServer: false,
      env: {
        // Les liens des e-mails (invitation, mot de passe) doivent pointer vers ce serveur de test.
        NEXT_PUBLIC_SITE_URL: `http://localhost:${PORT}`,
        // Diagnostic express : seul le faux site local échappe au refus des adresses internes, et seulement ici.
        DIAGNOSTIC_HOTES_TEST: "127.0.0.1:3201",
        SIKOLO_E2E: "1",
        // Phase 5 : premier jet par une IA simulée ; aucun appel au vrai service pendant les tests.
        SIKOLO_IA_SIMULEE: "1",
      },
    },
    { command: "node tests/e2e/faux-site/serveur.mjs", url: "http://127.0.0.1:3201", reuseExistingServer: false },
  ],
});
