import { expect, type Page } from "@playwright/test";
import { waitForCheckout, SAMPLE, kiosk, mockGuideOffline, type Lang } from "./kiosk";

/** attract → conversation → recommendations → grid → filters → product ×2 → basket → slip → done. */
export async function buyTwoItems(
  page: Page,
  lang: Lang,
  onScreen?: (name: string) => Promise<void>,
) {
  const k = kiosk(page, lang);
  await mockGuideOffline(page);
  await page.goto("/");
  if (lang === "ar") {
    await page.getByRole("button", { name: /Switch to Arabic/ }).tap();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  }
  await onScreen?.("attract");

  await k.attract().tap();
  await k.openChat();
  await expect(
    page.getByRole("heading", {
      level: 2,
      name: lang === "en" ? /Shada.*\?/ : /شذى.*؟/,
    }),
  ).toBeVisible();
  await k.closeChat();

  await k.button(k.t("suggestion.gift")).tap();
  await expect(page.getByRole("heading", { name: k.t("recommend.title") })).toBeVisible();
  // Reason lines are built from catalog fields only: strength · occasion · price.
  await expect(
    page.getByText(
      `${k.t("strength.soft")} · ${k.t("occasion.gift")} · ${k.t("price.aed", { amount: 85 })}`,
    ),
  ).toBeVisible();

  await k.button(k.t("recommend.seeAll")).tap();
  await expect(page.getByRole("heading", { name: k.t("grid.title") })).toBeVisible();
  await page.getByRole("button", { name: new RegExp(k.t("occasion.gift")) }).tap(); // clears the suggestion's filter

  await k.button(k.t("budget.over250")).tap();
  await expect(page.getByText(k.t("grid.empty"))).toBeVisible();
  await k.button(k.t("grid.clear")).tap();

  await k.button(k.t("category.bakhoor")).tap();
  await expect(page.locator("main ul > li")).toHaveCount(2);
  await k.button(k.t("category.bakhoor")).tap();
  await onScreen?.("grid");

  await k.openProduct(SAMPLE.attar);
  await onScreen?.("product");
  await k.addToBasket();
  await k.button(k.t("product.back")).tap();

  await k.openProduct(SAMPLE.bakhoor2);
  await k.addToBasket();

  await k.button(k.t("basket.button", { count: 2 })).tap();
  const basket = page.getByRole("dialog", { name: k.t("basket.title") });
  await basket
    .getByRole("button", { name: k.t("basket.increase", { name: SAMPLE.attar[lang] }) })
    .tap();
  await expect(basket).toContainText(k.t("price.aed", { amount: 240 }));
  await onScreen?.("basket");
  const checkout = waitForCheckout(page);
  await basket.getByRole("button", { name: k.t("basket.checkout") }).tap();

  await expect(page.getByRole("heading", { name: k.t("handoff.title") })).toBeVisible();
  const { orders } = await checkout;
  expect(new Set(orders.map((order) => order.maker.id)).size).toBe(2);
  for (const { maker } of orders)
    await expect(page.getByText(k.t("handoff.payAt", { maker: maker.displayName }))).toBeVisible();
  await expect(page.getByText(/SH-\d{3,}/)).toHaveCount(2);
  await expect(page.getByText(k.t("price.aed", { amount: 240 }))).toBeVisible();
  await onScreen?.("slip");

  await expect(page.locator("[data-slot=recap-qr]")).toBeVisible();
  await k.button(k.t("counter.leave")).tap();
  await k.expectAttract();
  // A finished visit goes back to the default language.
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
}
