// Shared ESLint config for the API and the packages.
// The kiosk has its own config (apps/kiosk/eslint.config.mjs) based on Next.js rules.
import js from "@eslint/js";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";
import shadaUi from "./packages/ui/eslint/index.mjs";

export default defineConfig([
  globalIgnores(["**/dist/**", "**/coverage/**", "**/.turbo/**", "apps/kiosk/**"]),
  js.configs.recommended,
  tseslint.configs.strict,
  {
    languageOptions: {
      globals: globals.node,
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_" },
      ],
    },
  },
  {
    // Design-system components may only use colour and type tokens.
    files: ["packages/ui/src/**/*.{ts,tsx}"],
    ignores: [
      "packages/ui/src/**/*.test.{ts,tsx}",
      "packages/ui/src/tokens/**",
      "packages/ui/src/theme-css.ts",
    ],
    plugins: { "shada-ui": shadaUi },
    rules: { "shada-ui/no-raw-style": "error" },
  },
]);
