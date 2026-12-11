import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { buyTwoItems } from "./flows";

/** Fails on serious or critical WCAG 2.1 A/AA problems on the screen as it is now. */
async function checkScreen(page: Page, name: string) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    // The paper grain is decoration laid over the whole page.
    .exclude("svg[aria-hidden='true']")
    .analyze();
  const serious = results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({
      screen: name,
      rule: v.id,
      impact: v.impact,
      nodes: v.nodes.slice(0, 3).map((n) => n.target.join(" ")),
    }));
  expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
}

for (const lang of ["en", "ar"] as const) {
  test(`attract, grid, product, basket and slip pass axe (${lang})`, async ({ page }) => {
    await buyTwoItems(page, lang, async (screen) => {
      // Let entrance animations finish so colours are measured at rest.
      await page.waitForTimeout(400);
      await checkScreen(page, `${lang}/${screen}`);
    });
  });
}
