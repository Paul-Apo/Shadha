import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import { defineConfig, globalIgnores } from "eslint/config";
import shadaUi from "@shada/ui/eslint";

export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([
    ".next/**",
    ".next-e2e/**",
    "public/sw.js",
    "public/sw-e2e.js",
    "public/vision/wasm/**",
    "out/**",
    "build/**",
    "playwright-report/**",
    "test-results/**",
    "next-env.d.ts",
  ]),
  {
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
  {
    // The kiosk and the design review page may only use @shada/ui colour and type tokens.
    files: [
      "src/app/(design)/**/*.{ts,tsx}",
      "src/app/(kiosk)/**/*.{ts,tsx}",
      "src/components/kiosk/**/*.{ts,tsx}",
      "src/voice/**/*.{ts,tsx}",
      "src/operator/**/*.{ts,tsx}",
    ],
    ignores: ["**/*.test.{ts,tsx}"],
    plugins: { "shada-ui": shadaUi },
    rules: { "shada-ui/no-raw-style": "error" },
  },
]);
