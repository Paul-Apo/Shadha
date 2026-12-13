import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { parseEnv } from "node:util";
import { syncOrderSchema } from "@shada/shared";
import { kiosk, SAMPLE } from "./kiosk";
import { decodeSlipQr } from "./qr";

for (const product of [SAMPLE.attar, SAMPLE.bakhoor2]) {
  test("offline checkout and durable sync for " + product.en, async ({ page, context }) => {
    const k = kiosk(page, "en");
    await page.goto("/");
    await page.waitForSelector('html[data-offline-ready="true"]');
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText("Offline mode")).toBeVisible();
    await k.attract().tap();
    await k.openChat();
    await expect(page.getByText(k.t("offline.caption"))).toBeVisible();
    await k.closeChat();
    await k.button(k.t("suggestion.everything")).tap();
    await k.openProduct(product);
    await k.addToBasket();
    await k.button(k.t("basket.button", { count: 1 })).tap();
    await k.button(k.t("basket.checkout")).tap();
    await expect(page.getByText(/L-001/)).toBeVisible();
    if (product === SAMPLE.attar) {
      const banner = await page
        .getByRole("status")
        .filter({ hasText: "Offline mode" })
        .boundingBox();
      const masthead = await page.getByRole("banner").boundingBox();
      expect(banner && masthead && banner.y + banner.height <= masthead.y + 1).toBeTruthy();
      await expect(page.getByText(k.t("basket.added"), { exact: false })).toBeHidden();
      await page.screenshot({ path: "test-results/offline-slip.jpg", quality: 85 });
      const url = new URL((await decodeSlipQr(page)) ?? "");
      expect(url.origin + url.pathname).toBe("https://wa.me/971500000000");
      expect(url.searchParams.get("text")).toContain("Sample Attar at Al Dhafra Festival");
    } else {
      await expect(page.locator('[data-slot="recap-qr"]')).toHaveCount(0);
      await expect(page.getByRole("heading", { name: new RegExp(product.maker.en) })).toBeVisible();
    }
    await page.reload();
    await expect(page.getByText(/waiting to sync/)).toBeVisible();
    const synced = page.waitForResponse("**/api/k/orders/sync");
    await context.setOffline(false);
    const response = await synced;
    expect(response.ok()).toBeTruthy();
    const body = syncOrderSchema.parse(response.request().postDataJSON());
    await expect(page.getByText(/waiting to sync/)).toHaveCount(0);
    const replay = await context.request.post("/api/k/orders/sync", { data: body });
    expect(await replay.json()).toEqual(await response.json());

    const env = parseEnv(readFileSync(new URL("../../api/.env", import.meta.url), "utf8"));
    const key = env.SUPABASE_SERVICE_ROLE_KEY ?? "";
    const rows = await fetch(
      env.SUPABASE_URL +
        "/rest/v1/orders?select=local_order_no,total_aed&sync_key=eq." +
        body.idempotencyKey,
      { headers: { apikey: key, authorization: "Bearer " + key } },
    );
    expect(await rows.json()).toEqual([
      { local_order_no: "L-001", total_aed: product === SAMPLE.attar ? 85 : 70 },
    ]);
  });
}
