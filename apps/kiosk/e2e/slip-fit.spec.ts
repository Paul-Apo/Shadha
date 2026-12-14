import { expect, test, type Page } from "@playwright/test";
import { PNG } from "pngjs";
import { SAMPLE, kiosk, mockGuideOffline, type Lang } from "./kiosk";

/**
 * The order slip must fit a 1920×1080 screen whatever the checkout holds: three makers with
 * long names, three lines each, with and without maker photos, in both languages. Checkout and
 * the maker profiles are answered by the test (SAMPLE data), so any shape can be tried.
 */
const LONG = {
  en: [
    "Sample Maker With A Rather Long Display Name",
    "Sample Maker B From The Western Region",
    "Sample Maker C And Daughters",
  ],
  ar: [
    "صانعة تجريبية باسم طويل جدًا من منطقة الظفرة",
    "صانعة تجريبية ب من المنطقة الغربية",
    "صانعة تجريبية ج وبناتها",
  ],
};
const ITEMS = {
  en: ["Sample Rose and Oud Perfume Oil", "Sample House Bakhoor", "Sample Dates with Saffron"],
  ar: ["دهن عطر تجريبي بالورد والعود", "بخور بيت تجريبي", "تمر تجريبي بالزعفران"],
};
const makerId = (n: number) => `00000000-0000-4000-a000-00000000010${n}`;
const productId = (m: number, n: number) => `00000000-0000-4000-b000-0000000002${m}${n}`;

function photo(): Buffer {
  const png = new PNG({ width: 64, height: 64 });
  png.data.fill(180);
  return PNG.sync.write(png);
}

async function answerCheckout(page: Page, lang: Lang, photos: boolean) {
  const names = LONG[lang];
  const orders = names.map((name, m) => {
    const items = ITEMS[lang].map((item, n) => ({
      productId: productId(m, n),
      name: item,
      quantity: n + 1,
      priceAed: 85,
      lineTotalAed: 85 * (n + 1),
    }));
    return {
      orderNo: `SH-9${m}${m}`,
      maker: { id: makerId(m), displayName: name },
      items,
      totalAed: items.reduce((sum, i) => sum + i.lineTotalAed, 0),
    };
  });
  await page.route("**/api/k/sessions/*/checkout", (route) =>
    route.fulfill({
      json: {
        orders,
        totalAed: orders.reduce((sum, o) => sum + o.totalAed, 0),
        recapUrl: "http://localhost/r/abababababababababababababababab",
      },
    }),
  );
  await page.route("**/e2e-maker-photo.png", (route) =>
    route.fulfill({ body: photo(), contentType: "image/png" }),
  );
  await page.route("**/api/k/makers/*", (route) => {
    const m = Number(route.request().url().split("?")[0]!.slice(-1));
    route.fulfill({
      json: {
        id: makerId(m),
        slug: `sample-maker-${m}`,
        display_name: names[m],
        display_names: { en: LONG.en[m], ar: LONG.ar[m] },
        bio: "",
        story: "A SAMPLE story that is long enough to wrap over several lines on the slip.",
        stall_label: lang === "ar" ? "الظفرة · عطور وبخور" : "Al Dhafra · Perfume and bakhoor",
        photo_url: photos ? `${new URL(page.url()).origin}/e2e-maker-photo.png` : null,
        is_sample: true,
        contacts: [
          { channel: "whatsapp", value: "+971500000000", label: "" },
          { channel: "instagram", value: "@sample.maker", label: "" },
        ],
      },
    });
  });
}

for (const lang of ["en", "ar"] as const) {
  for (const photos of [true, false]) {
    test(`a three-maker slip fits the screen (${lang}, ${photos ? "photos" : "no photos"})`, async ({
      page,
    }) => {
      const k = kiosk(page, lang);
      await mockGuideOffline(page);
      await page.goto("/");
      if (lang === "ar") {
        await page.getByRole("button", { name: /Switch to Arabic/ }).tap();
        await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      }
      await answerCheckout(page, lang, photos);
      await k.attract().tap();
      await k.button(k.t("suggestion.everything")).tap();
      await k.openProduct(SAMPLE.attar);
      await k.addToBasket();
      await k.button(k.t("basket.button", { count: 1 })).tap();
      await k.button(k.t("basket.checkout")).tap();

      await expect(page.getByRole("heading", { name: k.t("handoff.title") })).toBeVisible();
      await expect(page.getByText("+971500000000")).toHaveCount(3);
      if (photos) await expect(page.locator('[data-slot="meet-the-maker"] img')).toHaveCount(3);
      // Let the slips rise in and the photos load before measuring.
      await page.waitForTimeout(1200);

      const facts = await page.evaluate(() => {
        const slip = document.querySelector("section[aria-labelledby='handoff-title']")!;
        const boxes = [...slip.querySelectorAll("*")].map((el) => el.getBoundingClientRect());
        const header = document.querySelector("header")!.getBoundingClientRect();
        return {
          overlap: header.bottom - Math.min(...boxes.filter((b) => b.height > 0).map((b) => b.top)),
          sidebarSpill:
            slip.querySelector("aside")!.scrollHeight - slip.querySelector("aside")!.clientHeight,
          spill: slip.scrollHeight - slip.clientHeight,
          sideways: document.documentElement.scrollWidth - window.innerWidth,
          bottom: Math.max(...boxes.map((b) => b.bottom)),
          right: Math.max(...boxes.map((b) => b.right)),
          left: Math.min(...boxes.filter((b) => b.width > 0).map((b) => b.left)),
        };
      });
      expect(facts.sidebarSpill, "the counter controls scroll").toBeLessThanOrEqual(1);
      expect(facts.spill, "the slip scrolls").toBeLessThanOrEqual(1);
      expect(facts.overlap, "the slips run up under the header").toBeLessThanOrEqual(0);
      expect(facts.sideways, "the page scrolls sideways").toBeLessThanOrEqual(0);
      expect(facts.bottom, "something runs off the bottom").toBeLessThanOrEqual(1080);
      expect(facts.right, "something runs off the end").toBeLessThanOrEqual(1920);
      expect(facts.left, "something runs off the start").toBeGreaterThanOrEqual(0);
      await page.screenshot({
        path: `test-results/slip-fit-${lang}-${photos ? "photos" : "plain"}.png`,
      });
    });
  }
}
