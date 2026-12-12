import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { E2E_IDLE_MS } from "./constants";
import { SAMPLE, kiosk, mockGuideOffline } from "./kiosk";

const camel = (page: import("@playwright/test").Page) => page.locator('[data-slot="camel"]');

test("the camel stands on attract, greets on the first tap, is curious about a product and resets when idle", async ({
  page,
}) => {
  const k = kiosk(page, "en");
  await mockGuideOffline(page);
  await page.goto("/");
  await expect(camel(page).locator("#head")).toBeVisible();
  await expect(camel(page)).toHaveAttribute("data-camel-emotion", "idle");

  await k.attract().tap();
  await expect(camel(page)).toHaveAttribute("data-camel-cue", "start");
  await expect(camel(page)).toHaveAttribute("data-camel-trigger", "greet");
  await expect(camel(page)).toHaveAttribute("data-camel-emotion", "happy");

  await k.button(k.t("suggestion.gift")).tap();
  await k.openProduct(SAMPLE.attar);
  await expect(camel(page)).toHaveAttribute("data-camel-emotion", "curious");

  await k.addToBasket();
  await expect(camel(page)).toHaveAttribute("data-camel-trigger", "hop");
  await expect(camel(page)).toHaveAttribute("data-camel-emotion", "excited");

  // Untouched, the visit ends and the camel goes back to its attract behaviour.
  await expect(page.getByRole("button", { name: /Tap to talk/ })).toBeVisible({
    timeout: E2E_IDLE_MS + 10_000,
  });
  await expect(camel(page)).toHaveAttribute("data-camel-cue", "reset");
  await expect(camel(page)).toHaveAttribute("data-camel-emotion", "idle");
});

test("the camel never blocks a touch target", async ({ page }) => {
  await page.goto("/");
  await expect(camel(page)).toHaveCSS("pointer-events", "none");
});

test("idle animation keeps the main thread free (10 s)", async ({ page }) => {
  await page.goto("/");
  await expect(camel(page).locator("#head")).toBeVisible();
  const report = await page.evaluate(async () => {
    const long: number[] = [];
    const observer = new PerformanceObserver((list) => {
      for (const e of list.getEntries()) long.push(Math.round(e.duration));
    });
    observer.observe({ type: "longtask", buffered: false });
    let frames = 0;
    const start = performance.now();
    await new Promise<void>((done) => {
      const tick = () => {
        frames += 1;
        if (performance.now() - start < 10_000) requestAnimationFrame(tick);
        else done();
      };
      requestAnimationFrame(tick);
    });
    observer.disconnect();
    const seconds = (performance.now() - start) / 1000;
    return { seconds: +seconds.toFixed(1), fps: +(frames / seconds).toFixed(1), longTasks: long };
  });
  mkdirSync("test-results", { recursive: true });
  writeFileSync("test-results/camel-idle-perf.json", `${JSON.stringify(report, null, 2)}\n`);
  console.log("Camel idle, 10 s:", JSON.stringify(report));
  expect(report.longTasks).toEqual([]);
});
