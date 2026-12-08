import { loadEnvConfig } from "@next/env";
import { defineConfig, devices } from "@playwright/test";

// Charge .env.local comme le fait `next start`, pour que les tests voient la même configuration.
loadEnvConfig(process.cwd());

const PORT = 3200;

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, locale: "fr-FR" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: {
    // Teste le build de production, comme en ligne.
    command: `npm run build && npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    timeout: 240_000,
    reuseExistingServer: false,
  },
});
