import { checkoutResponseSchema } from "@shada/shared";
import { expect, type Page } from "@playwright/test";
import ar from "../src/i18n/ar.json" with { type: "json" };
import en from "../src/i18n/en.json" with { type: "json" };

export type Lang = "en" | "ar";
const dict = { en, ar };

/** SAMPLE seed products used by the flows. */
export const SAMPLE = {
  attar: {
    en: "Sample Attar",
    ar: "عطر تجريبي",
    maker: { en: "Sample Maker A", ar: "صانع تجريبي أ" },
  },
  bakhoor2: {
    en: "Sample Bakhoor 2",
    ar: "بخور تجريبي ٢",
    maker: { en: "Sample Maker C", ar: "صانع تجريبي ج" },
  },
} as const;

/** Catalog flows also verify that the kiosk can fall back when text chat is unavailable. */
export async function mockGuideOffline(page: Page) {
  await page.route("**/api/k/chat/text", (route) =>
    route.fulfill({ status: 503, json: { error: { code: "text_unavailable" } } }),
  );
}

/** Drives the kiosk by touch, with every label taken from the app's own dictionaries. */
export function kiosk(page: Page, lang: Lang) {
  const t = (
    key: Exclude<keyof typeof en, "voice" | "recap">,
    vars: Record<string, string | number> = {},
  ) => dict[lang][key].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
  const button = (name: string | RegExp) =>
    page.getByRole("button", { name, exact: typeof name === "string" });

  return {
    t,
    button,
    attract: () => page.getByRole("button", { name: /Tap to talk/ }),
    async expectAttract() {
      await expect(page.getByRole("button", { name: /Tap to talk/ })).toBeVisible();
    },
    /** Opens a product from its clipping; the page's main heading is the name in the visit's language. */
    async openProduct(product: { en: string; ar: string }) {
      // The clipping's button is named by its content: stamp, product name and price.
      await page
        .getByRole("button")
        .filter({ has: page.getByText(product[lang], { exact: true }) })
        .tap();
      await expect(page.getByRole("heading", { level: 2, name: product[lang] })).toBeVisible();
    },
    /** The conversation is tucked away until the visitor opens it. */
    async openChat() {
      await button(t("conversation.chat")).tap();
      await expect(page.locator("#chat-panel")).toBeVisible();
    },
    async closeChat() {
      await button(t("conversation.closeChat")).tap();
      await expect(page.locator("#chat-panel")).toBeHidden();
    },
    async addToBasket() {
      await button(t("basket.add")).first().tap();
      await expect(page.getByRole("status").filter({ hasText: t("basket.added") })).toBeVisible();
    },
  };
}

export async function waitForCheckout(page: Page) {
  const response = await page.waitForResponse((r) =>
    /^\/api\/k\/sessions\/[^/]+\/checkout$/.test(new URL(r.url()).pathname),
  );
  return checkoutResponseSchema.parse(await response.json());
}
