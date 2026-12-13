import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig, devices } from "@playwright/test";
import { API_PORT, E2E_IDLE_MS, E2E_PIN, KIOSK_PORT } from "./e2e/constants";

/**
 * End-to-end tests against the real API and local Supabase (SAMPLE seed).
 * Run from the repository root with `pnpm e2e`. They need `apps/api/.env`
 * (see the API README) and Docker for Supabase; global-setup starts Supabase if needed.
 */

const apiDir = fileURLToPath(new URL("../api", import.meta.url));

function apiKioskToken(): string {
  const file = `${apiDir}/.env`;
  if (!existsSync(file))
    throw new Error("apps/api/.env is missing: copy apps/api/.env.example first");
  const token = /^KIOSK_TOKEN=(.+)$/m.exec(readFileSync(file, "utf8"))?.[1]?.trim();
  if (!token) throw new Error("KIOSK_TOKEN is not set in apps/api/.env");
  return token;
}

export default defineConfig({
  testDir: "./e2e",
  globalSetup: "./e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://localhost:${KIOSK_PORT}`,
    // Uses the installed Google Chrome; set PW_BUNDLED=1 after `pnpm exec playwright install chromium`.
    ...devices["Desktop Chrome"],
    ...(process.env.PW_BUNDLED ? {} : { channel: "chrome" }),
    viewport: { width: 1920, height: 1080 },
    hasTouch: true,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "pair", testMatch: /pair\.setup\.ts/ },
    {
      name: "kiosk",
      dependencies: ["pair"],
      testIgnore: /pair\.setup\.ts/,
      use: { storageState: "test-results/.paired.json" },
    },
  ],
  webServer: [
    {
      name: "api",
      command: "pnpm --filter @shada/shared build && pnpm build && node dist/server.js",
      cwd: apiDir,
      url: `http://localhost:${API_PORT}/health`,
      env: {
        PORT: String(API_PORT),
        LOG_LEVEL: "warn",
        CORS_ORIGINS: `http://localhost:${KIOSK_PORT},http://127.0.0.1:${KIOSK_PORT}`,
        // Tests never use OpenAI: they must not spend credit or depend on a live model.
        // A dummy key makes text chat fail fast, so the kiosk takes its offline fallbacks.
        VOICE_ENABLED: "false",
        OPENAI_API_KEY: "e2e-no-openai",
        // QR codes and recap links point at this test kiosk.
        PUBLIC_RECAP_BASE_URL: `http://localhost:${KIOSK_PORT}/r`,
      },
      reuseExistingServer: false,
      timeout: 120_000,
    },
    {
      name: "kiosk",
      command: `pnpm build && pnpm exec next start --port ${KIOSK_PORT}`,
      url: `http://localhost:${KIOSK_PORT}/pair`,
      env: {
        NEXT_DIST_DIR: ".next-e2e",
        NEXT_PUBLIC_E2E_WORKER: "1",
        API_URL: `http://localhost:${API_PORT}`,
        KIOSK_TOKEN: apiKioskToken(),
        KIOSK_PIN: E2E_PIN,
        KIOSK_COOKIE_SECRET: randomBytes(32).toString("hex"),
        KIOSK_ID: "kiosk-e2e",
        NEXT_PUBLIC_IDLE_RESET_MS: String(E2E_IDLE_MS),
        NEXT_PUBLIC_DEFAULT_LANGUAGE: "en",
        // Headless Chrome draws WebGL in software at a frame or two a second, which would starve
        // every other test; the 3D camel has its own test in the camel lab.
        NEXT_PUBLIC_CAMEL_ENGINE: "none",
      },
      reuseExistingServer: false,
      timeout: 240_000,
    },
  ],
});
