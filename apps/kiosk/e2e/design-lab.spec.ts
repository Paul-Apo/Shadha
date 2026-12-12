import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * The design system review page (/lab/design): its switches, and the five SAMPLE mock screens
 * in both languages. Set DESIGN_SHOTS=<folder> to also save screenshots of every screen.
 */
const SCREENS = ["attract", "conversation", "product", "slip", "recap"] as const;
const shots = process.env.DESIGN_SHOTS;

async function settle(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  // Entrances are slow on purpose (800 ms); wait for them to finish.
  await page.waitForTimeout(1500);
}

test("the review page switches type pairing, palette and language", async ({ page }) => {
  await page.goto("/lab/design");
  const lab = page.getByTestId("design-lab");
  await expect(lab).toHaveAttribute("data-pairing", "a");
  await expect(lab).toHaveAttribute("data-palette", "ivory");

  await page.getByRole("group", { name: "Type" }).getByRole("button", { name: /^B/ }).click();
  await page.getByRole("group", { name: "Palette" }).getByRole("button", { name: "Dune" }).click();
  await expect(lab).toHaveAttribute("data-pairing", "b");
  await expect(lab).toHaveAttribute("data-palette", "dune");
  await expect(page).toHaveURL(/pairing=b/);
  await expect(page).toHaveURL(/palette=dune/);
  const canvas = await lab.evaluate((el) => getComputedStyle(el).backgroundColor);
  expect(canvas).toBe("rgb(244, 228, 188)");

  await page
    .getByRole("group", { name: "Language" })
    .getByRole("button", { name: "العربية" })
    .click();
  await expect(page.locator('#components [lang="ar"][dir="rtl"]').first()).toBeVisible();
});

for (const lang of ["en", "ar"] as const) {
  for (const screen of SCREENS) {
    test(`${screen} screen (${lang}) fits and keeps to the type scale`, async ({ page }) => {
      const phone = screen === "recap";
      await page.setViewportSize(
        phone ? { width: 390, height: 844 } : { width: 1920, height: 1080 },
      );
      await page.goto(`/lab/design?screen=${screen}&lang=${lang}`);
      const root = page.getByTestId("design-screen");
      await expect(
        root.locator(`[lang="${lang}"][dir="${lang === "ar" ? "rtl" : "ltr"}"]`).first(),
      ).toBeVisible();
      await settle(page);

      const width = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(width).toBeLessThanOrEqual(phone ? 390 : 1920);

      // Nothing a visitor reads on the kiosk is under 28 px.
      const smallest = await root.evaluate((el) => {
        let min = Infinity;
        for (const node of el.querySelectorAll("*")) {
          const own = [...node.childNodes].some(
            (child) => child.nodeType === 3 && child.textContent?.trim(),
          );
          if (own) min = Math.min(min, parseFloat(getComputedStyle(node).fontSize));
        }
        return min;
      });
      if (!phone) expect(smallest).toBeGreaterThanOrEqual(28);

      if (screen === "conversation") {
        // The camel and the visitor speak at the same size.
        const sizes = await root
          .locator(".type-body")
          .evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).fontSize));
        expect(new Set(sizes).size).toBe(1);
        // All six turns are on screen.
        const turns = await root.locator(".type-body").evaluateAll(
          (nodes) =>
            nodes.filter((node) => {
              const box = node.getBoundingClientRect();
              return box.top >= 0 && box.bottom <= 1080;
            }).length,
        );
        expect(turns).toBeGreaterThanOrEqual(7);
      }

      if (!phone) {
        // The kiosk screen fills the frame without spilling past the bottom edge.
        const bottom = await root.evaluate((el) => {
          const frame = el.firstElementChild!.getBoundingClientRect();
          let max = 0;
          for (const node of el.querySelectorAll("button, p, h1, h2, h3")) {
            max = Math.max(max, node.getBoundingClientRect().bottom - frame.top);
          }
          return max;
        });
        expect(bottom).toBeLessThanOrEqual(1080);
      }

      if (shots) {
        mkdirSync(shots, { recursive: true });
        await page.screenshot({ path: `${shots}/${screen}-${lang}.png`, fullPage: phone });
      }
    });
  }
}

test.describe("unpaired", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("the review page is not served to an unpaired browser", async ({ page }) => {
    await page.goto("/lab/design");
    await expect(page.getByTestId("design-lab")).toHaveCount(0);
  });
});
