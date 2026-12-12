import { mkdirSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";
import { buyTwoItems } from "./flows";
import { SAMPLE, kiosk, mockGuideOffline } from "./kiosk";

const out = "test-results/rtl";

/** Layout facts every Arabic screen must keep, measured in the browser. */
async function checkArabicScreen(page: Page, screen: string) {
  const facts = await page.evaluate(() => {
    const html = document.documentElement;
    const body = getComputedStyle(document.body);
    const masthead = document.querySelector("header");
    const brand = masthead?.querySelector("h1, [data-brand], p, span");
    const brandBox = brand?.getBoundingClientRect();
    const headings = [...document.querySelectorAll("main h2")].filter(
      (h) => (h as HTMLElement).offsetParent !== null,
    );
    return {
      dir: html.dir,
      lang: html.lang,
      bodySize: parseFloat(body.fontSize),
      lineHeight: parseFloat(body.lineHeight) / parseFloat(body.fontSize),
      overflowX: html.scrollWidth - window.innerWidth,
      // In RTL the masthead starts on the right.
      brandOnRight: brandBox ? brandBox.right > window.innerWidth / 2 : null,
      headingsRtl: headings.map((h) => getComputedStyle(h).direction),
    };
  });
  expect(facts.dir, screen).toBe("rtl");
  expect(facts.lang, screen).toBe("ar");
  // Arabic runs larger than Latin so it reads from 2-3 m.
  expect(facts.bodySize, screen).toBeGreaterThanOrEqual(32);
  expect(facts.lineHeight, screen).toBeGreaterThanOrEqual(1.6);
  expect(facts.overflowX, `${screen} scrolls sideways`).toBeLessThanOrEqual(0);
  if (facts.brandOnRight !== null) expect(facts.brandOnRight, screen).toBe(true);
  for (const direction of facts.headingsRtl) expect(direction, screen).toBe("rtl");
  await page.screenshot({ path: `${out}/ar-${screen}.png`, animations: "disabled" });
}

test("every main screen lays out right-to-left in Arabic", async ({ page }) => {
  mkdirSync(out, { recursive: true });
  const k = kiosk(page, "ar");
  await buyTwoItems(page, "ar", async (screen) => {
    if (screen === "attract") return; // The attract screen is shared by both languages.
    await checkArabicScreen(page, screen);

    if (screen === "product") {
      // The Arabic name leads; the English name follows, marked as English.
      const english = page.locator('main p[lang="en"]', { hasText: SAMPLE.attar.en });
      await expect(english).toBeVisible();
      // The back arrow points the reading direction; the camel art is not mirrored.
      const arrow = page
        .getByRole("button", { name: k.t("product.back") })
        .locator("span")
        .first();
      expect(await arrow.evaluate((el) => getComputedStyle(el).rotate)).toBe("180deg");
    }

    if (screen === "slip") {
      // Prices stay in Western digits unless the operator turns Arabic-Indic digits on.
      await expect(page.getByText(k.t("price.aed", { amount: 240 }))).toContainText("240");
      // The whole slip fits on screen without scrolling, so the maker sees every line.
      const slip = page
        .locator("section")
        .filter({ hasText: k.t("handoff.title") })
        .first();
      await expect(slip).toHaveCSS("opacity", "1");
      const spill = await slip.evaluate((el) => el.scrollHeight - el.clientHeight);
      expect(spill).toBeLessThanOrEqual(1);
      // A Latin contact line keeps its own order inside the Arabic slip.
      const contact = page.getByText("+971500000000").first();
      await expect(contact).toBeVisible();
    }
  });
});

test("typing Arabic switches the screen to Arabic, and a manual choice wins", async ({ page }) => {
  const en = kiosk(page, "en");
  await mockGuideOffline(page);
  await page.goto("/");
  await en.attract().tap();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  const question = page.locator("#guide-question");
  await question.fill("شو هو البخور؟");
  await question.press("Enter");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");

  // The visitor taps English: from now on Arabic input doesn't switch it back.
  await page
    .getByRole("button", { name: /Switch to English|English/ })
    .first()
    .tap();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await question.fill("كم سعر العطر؟");
  await question.press("Enter");
  await page.waitForTimeout(500);
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
});
