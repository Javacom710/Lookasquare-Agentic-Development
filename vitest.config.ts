import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: { "npm:@cfworker/json-schema@4.1.9": "@cfworker/json-schema" },
  },
  test: {
    include: ["supabase/functions/_shared/**/*.test.ts", "app/src/**/*.test.ts", "supabase/migrations/*.test.ts", "supabase/seed/*.test.ts", "evals/**/*.test.ts"],
    environment: "node",
  },
});
