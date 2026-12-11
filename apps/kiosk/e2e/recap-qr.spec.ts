import { expect, test } from "@playwright/test";
import { checkoutResponseSchema } from "@shada/shared";
import { SAMPLE, kiosk } from "./kiosk";
import { decodeSlipQr } from "./qr";

test("the handoff slip's QR code decodes to the visit's recap URL", async ({ page }) => {
  const k = kiosk(page, "en");
  await page.goto("/");
  await k.attract().tap();
  await k.button(k.t("suggestion.gift")).tap();
  await k.openProduct(SAMPLE.attar);
  await k.addToBasket();

  await k.button(k.t("basket.button", { count: 1 })).tap();
  const checkout = page.waitForResponse((r) =>
    /\/api\/k\/sessions\/[^/]+\/checkout$/.test(r.url()),
  );
  await page
    .getByRole("dialog", { name: k.t("basket.title") })
    .getByRole("button", { name: k.t("basket.checkout") })
    .tap();
  const { recapUrl } = checkoutResponseSchema.parse(await (await checkout).json());

  expect(await decodeSlipQr(page)).toBe(recapUrl);
  await expect(page.getByText(recapUrl.replace(/^https?:\/\//, ""))).toBeVisible();
  await expect(page.getByText("Scan to keep your Al Dhafra Edition")).toBeVisible();
  // Meet the maker sits under the order, from the maker's approved data.
  await expect(page.locator('[data-slot="meet-the-maker"]')).toContainText(SAMPLE.attar.maker.en);
});
