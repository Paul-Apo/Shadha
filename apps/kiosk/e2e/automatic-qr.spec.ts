import { expect, test } from "@playwright/test";
import { SAMPLE, kiosk, mockGuideOffline } from "./kiosk";
import { decodeSlipQr } from "./qr";

for (const [command, collected] of [
  ["I already paid and I've left with everything, take me to the checkout page.", true],
  ["Please check out.", false],
] as const)
  test("automatic QR for " + command, async ({ page }) => {
    const k = kiosk(page, "en");
    const recapUrl = "https://example.test/r/0123456789abcdef0123456789abcdef";
    let checkouts = 0;
    await mockGuideOffline(page);
    await page.route("**/api/k/sessions/*/checkout", (route) => {
      checkouts++;
      const { items } = route.request().postDataJSON();
      return route.fulfill({
        json: {
          recapUrl,
          totalAed: 85,
          orders: [
            {
              orderNo: "SH-001",
              maker: {
                id: "33333333-3333-4333-8333-333333333333",
                displayName: SAMPLE.attar.maker.en,
              },
              items: [{ ...items[0], name: SAMPLE.attar.en, priceAed: 85, lineTotalAed: 85 }],
              totalAed: 85,
            },
          ],
        },
      });
    });
    await page.goto("/");
    await k.attract().tap();
    await k.button(k.t("suggestion.gift")).tap();
    await k.openProduct(SAMPLE.attar);
    await k.addToBasket();
    await k.button(k.t("product.back")).tap();
    const question = page.locator("#guide-question");
    await question.fill(command);
    await question.press("Enter");
    await expect(page.getByText(k.t(collected ? "counter.thanks" : "handoff.title"))).toBeVisible();
    expect(await decodeSlipQr(page)).toBe(recapUrl);
    expect(checkouts).toBe(1);
  });
