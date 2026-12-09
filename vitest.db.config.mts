import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";

// Tests des règles d'accès : exigent Supabase local démarré (`npx supabase start`).
export default defineConfig({
  test: {
    include: ["tests/db/**/*.test.ts"],
    environment: "node",
    env: loadEnv("test", process.cwd(), ""),
    fileParallelism: false,
    // Création de comptes Auth et connexions : lent quand le poste est chargé.
    hookTimeout: 60_000,
    testTimeout: 30_000,
  },
});
