import { expect, test } from "@playwright/test";
import { E2E_IDLE_MS } from "./constants";
import { kiosk, mockGuideOffline } from "./kiosk";

test("an untouched kiosk ends the visit and returns to attract with an empty basket", async ({
  page,
}) => {
  const k = kiosk(page, "en");
  await mockGuideOffline(page);
  await page.goto("/");
  await k.attract().tap();
  await k.button(k.t("suggestion.gift")).tap();
  await k.addToBasket();
  await expect(k.button(k.t("basket.button", { count: 1 }))).toBeVisible();

  const ended = page.waitForRequest(
    (r) => r.method() === "POST" && /\/api\/k\/sessions\/[0-9a-f-]+\/end$/.test(r.url()),
    { timeout: E2E_IDLE_MS + 10_000 },
  );
  const startedAt = Date.now();
  await ended;
  expect(Date.now() - startedAt).toBeGreaterThan(E2E_IDLE_MS - 3000);
  await k.expectAttract();

  await k.attract().tap();
  await expect(k.button(k.t("basket.button", { count: 0 }))).toBeVisible();
});
