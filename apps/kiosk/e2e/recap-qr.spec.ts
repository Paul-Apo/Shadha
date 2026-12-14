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

  await expect(page.locator('[data-slot="meet-the-maker"]')).toContainText(SAMPLE.attar.maker.en);
  await expect(page.locator("[data-recap-url]")).toHaveCount(0);
  const code = await page.getByTestId("return-code").innerText();
  await k.button(k.t("counter.leave")).tap();
  await page.getByRole("button", { name: /Back from the counter/ }).tap();
  await page.getByLabel(k.t("counter.code")).fill(code);
  await k.button(k.t("counter.confirm")).tap();
  expect(await decodeSlipQr(page)).toBe(recapUrl);
  await expect(page.getByText(recapUrl.replace(/^https?:\/\//, ""))).toBeVisible();
  await expect(page.getByText("Scan to keep your Al Dhafra Edition")).toBeVisible();
});
