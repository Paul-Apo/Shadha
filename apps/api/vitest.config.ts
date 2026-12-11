import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    // Database tests need a running local Supabase; run them with `pnpm db:test`.
    exclude: ["src/**/*.db.test.ts"],
  },
});
