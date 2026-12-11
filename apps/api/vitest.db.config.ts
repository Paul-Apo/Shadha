import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["src/**/*.db.test.ts"],
    testTimeout: 20_000,
    hookTimeout: 30_000,
    // The tests share one database, so run files one at a time.
    fileParallelism: false,
  },
});
