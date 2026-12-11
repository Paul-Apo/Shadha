import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { test } from "@playwright/test";
import { buyTwoItems } from "./flows";

/** Refreshes docs/screenshots (SAMPLE data only). Runs only with SCREENSHOTS=1. */
const out = fileURLToPath(new URL("../../../docs/screenshots", import.meta.url));

test.skip(!process.env.SCREENSHOTS, "set SCREENSHOTS=1 to refresh docs/screenshots");

for (const lang of ["en", "ar"] as const) {
  test(`screenshots (${lang})`, async ({ page }) => {
    mkdirSync(out, { recursive: true });
    await buyTwoItems(page, lang, async (screen) => {
      await page.waitForTimeout(500);
      await page.screenshot({ path: `${out}/${lang}-${screen}.jpg`, type: "jpeg", quality: 80 });
    });
  });
}
