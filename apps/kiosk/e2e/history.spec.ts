import { expect, test } from "@playwright/test";
import { kiosk } from "./kiosk";
test("history comes first and only an explicit yes adds the displayed product", async ({
  page,
}) => {
  const k = kiosk(page, "en");
  await page.goto("/");
  await k.attract().tap();
  const input = page.locator("#guide-question");
  await input.fill("I love hosting friends");
  const response = page.waitForResponse("**/api/k/chat/text");
  await input.press("Enter");
  const { reply } = await (await response).json();
  expect(reply).toMatch(/majlis|guest|caravan|Emirati|tradition|families|generation/i);
  expect(reply).not.toMatch(/AED|maker|basket|cart|\?/i);
  const offer = page.getByText(/^Shall I add .+ to your basket\?$/);
  await expect(offer).toHaveCount(0);
  await expect(offer).toBeVisible({ timeout: 7000 });
  await expect(k.button(k.t("basket.button", { count: 0 }))).toBeVisible();
  await input.fill("Yes please");
  await input.press("Enter");
  await expect(k.button(k.t("basket.button", { count: 1 }))).toBeVisible();
});
