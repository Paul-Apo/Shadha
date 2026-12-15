import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { waitForCheckout, SAMPLE, kiosk } from "./kiosk";
import { decodeSlipQr } from "./qr";
import { backdateVisit, recapVisit } from "./recap-fixtures";

const PHONE = { width: 390, height: 844 };

async function noSeriousAxeIssues(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .exclude("svg[aria-hidden='true']")
    .analyze();
  const serious = results.violations
    .filter((v) => v.impact === "serious" || v.impact === "critical")
    .map((v) => ({ rule: v.id, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) }));
  expect(serious, JSON.stringify(serious, null, 2)).toEqual([]);
}

test("by touch: the slip's QR opens a working recap for the visit", async ({ page }) => {
  const k = kiosk(page, "en");
  await page.goto("/");
  await k.attract().tap();
  await k.button(k.t("suggestion.gift")).tap();
  await k.openProduct(SAMPLE.attar);
  await k.addToBasket();
  await k.button(k.t("basket.button", { count: 1 })).tap();
  const checkout = waitForCheckout(page);
  await page
    .getByRole("dialog", { name: k.t("basket.title") })
    .getByRole("button", { name: k.t("basket.checkout") })
    .tap();

  const { orders } = await checkout;
  const url = await decodeSlipQr(page);
  expect(url).toMatch(/\/r\/[0-9a-f]{32}$/);
  await page.setViewportSize(PHONE);
  const res = await page.goto(url ?? "");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    `Visitor discovers ${SAMPLE.attar.en} at the Al Dhafra souq`,
  );
  await expect(
    page.getByRole("link", { name: `Order again on WhatsApp · ${orders[0]!.maker.displayName}` }),
  ).toBeVisible();
});

test.describe("on a phone", () => {
  test.use({ viewport: PHONE, storageState: { cookies: [], origins: [] } });

  for (const lang of ["en", "ar"] as const) {
    test(`the recap reads as a front page in ${lang} and passes axe`, async ({ page }) => {
      const { recapUrl } = await recapVisit();
      await page.goto(`${recapUrl}?lang=${lang}`);
      await expect(page.locator("html")).toHaveAttribute("data-preset", "phone");
      await expect(page.locator("html")).toHaveAttribute("lang", lang);
      await expect(page.locator("html")).toHaveAttribute("dir", lang === "ar" ? "rtl" : "ltr");
      await expect(page.getByRole("heading", { level: 1 })).toContainText(SAMPLE.attar[lang]);
      await expect(
        page.getByText(lang === "ar" ? "عينة" : "Sample", { exact: true }).first(),
      ).toBeVisible();
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);

      // Nothing wider than the phone.
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(overflow).toBeLessThanOrEqual(0);

      await noSeriousAxeIssues(page);
      mkdirSync("test-results/recap", { recursive: true });
      await page.screenshot({ path: `test-results/recap/recap-${lang}.png`, fullPage: true });

      // The language switch keeps the same edition.
      await page
        .getByRole("link", { name: lang === "ar" ? "Read in English" : "اقرأ بالعربية" })
        .tap();
      await expect(page.locator("html")).toHaveAttribute("lang", lang === "ar" ? "en" : "ar");
    });
  }

  test("Order again goes through the API to the maker's WhatsApp", async ({ page, request }) => {
    const { recapUrl } = await recapVisit();
    await page.goto(recapUrl);
    const href = await page
      .getByRole("link", { name: `Order again on WhatsApp · ${SAMPLE.attar.maker.en}` })
      .getAttribute("href");
    expect(href).toMatch(/\/r\/[0-9a-f]{32}\/reorder\/[0-9a-f-]{36}$/);
    const res = await request.get(href ?? "", { maxRedirects: 0 });
    expect(res.status()).toBe(302);
    expect(res.headers().location).toMatch(/^https:\/\/wa\.me\/971500000000\?text=/);
  });

  test("an unknown edition is a 404 and an old one has expired", async ({ page }) => {
    const missing = await page.goto("/r/abababababababababababababababab");
    expect(missing?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "This edition isn't available" })).toBeVisible();
    await noSeriousAxeIssues(page);

    const { sessionId, recapUrl } = await recapVisit();
    await backdateVisit(sessionId);
    await page.goto(`${recapUrl}?lang=ar`);
    await expect(page.getByRole("heading", { name: "انتهت صلاحية هذه النسخة" })).toBeVisible();
    await noSeriousAxeIssues(page);
  });

  test("the recap works unpaired while the kiosk API stays locked", async ({ page, request }) => {
    const { recapUrl } = await recapVisit();
    expect((await page.goto(recapUrl))?.status()).toBe(200);
    await expect(page).toHaveURL(recapUrl);
    const locked = await request.get("/api/k/catalog/index");
    expect(locked.status()).toBe(401);
  });
});
