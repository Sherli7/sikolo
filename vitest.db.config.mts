import { defineConfig } from "vitest/config";
import { loadEnv } from "vite";

// Tests des règles d'accès : exigent Supabase local démarré (`npx supabase start`).
export default defineConfig({
  test: {
    include: ["tests/db/**/*.test.ts"],
    environment: "node",
    env: loadEnv("test", process.cwd(), ""),
    fileParallelism: false,
  },
});
