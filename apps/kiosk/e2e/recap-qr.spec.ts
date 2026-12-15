import { expect, test } from "@playwright/test";
import { waitForCheckout, SAMPLE, kiosk } from "./kiosk";
import { decodeSlipQr } from "./qr";

test("the handoff slip's QR code decodes to the visit's recap URL", async ({ page }) => {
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
  const { recapUrl, orders } = await checkout;

  await expect(page.locator('[data-slot="meet-the-maker"]')).toContainText(
    orders[0]!.maker.displayName,
  );
  expect(await decodeSlipQr(page)).toBe(recapUrl);
  const code = await page.getByTestId("return-code").innerText();
  await k.button(k.t("counter.leave")).tap();
  await page.getByRole("button", { name: k.t("counter.back") }).tap();
  await page.getByLabel(k.t("counter.code")).fill(code);
  await k.button(k.t("counter.confirm")).tap();
  expect(await decodeSlipQr(page)).toBe(recapUrl);
  await expect(page.getByText(recapUrl.replace(/^https?:\/\//, ""))).toBeVisible();
  await expect(page.getByText("Scan to keep your Al Dhafra Edition")).toBeVisible();
});

test("welcome QR opens the public catalog without pairing or starting a visit", async ({
  page,
  browser,
}) => {
  await page.goto("/");
  const url = await decodeSlipQr(page);
  expect(url).toBe(new URL("/catalog?lang=en", page.url()).href);
  const phone = await browser.newPage({
    viewport: { width: 390, height: 844 },
    storageState: { cookies: [], origins: [] },
  });
  try {
    await phone.goto(url!);
    await expect(phone.getByRole("heading", { name: SAMPLE.attar.en, exact: true })).toBeVisible();
    await phone.getByRole("link", { name: "العربية" }).click();
    await expect(phone.getByRole("heading", { name: SAMPLE.attar.ar, exact: true })).toBeVisible();
  } finally {
    await phone.close();
  }
  await kiosk(page, "en").expectAttract();
});
