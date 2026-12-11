import { mkdirSync, writeFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

const KB = 1024;

/** The attract screen must stay light: small JS, no big images, subset fonts. */
test("the first load of the attract screen is light", async ({ page }) => {
  await page.goto("/", { waitUntil: "networkidle" });
  await expect(page.getByRole("button", { name: /Tap to talk/ })).toBeVisible();

  const resources = await page.evaluate(() =>
    performance.getEntriesByType("resource").map((e) => {
      const r = e as PerformanceResourceTiming;
      return {
        name: r.name,
        type: r.initiatorType,
        transfer: r.transferSize,
        body: r.decodedBodySize,
      };
    }),
  );
  const nav = await page.evaluate(() => {
    const n = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
    return { transfer: n.transferSize, body: n.decodedBodySize };
  });

  const sum = (xs: { transfer: number }[]) => xs.reduce((s, x) => s + x.transfer, 0);
  const js = resources.filter((r) => r.name.endsWith(".js"));
  const css = resources.filter((r) => r.name.endsWith(".css"));
  const fonts = resources.filter((r) => /\.woff2?$/.test(r.name));
  const images = resources.filter((r) => /\.(png|jpe?g|webp|avif|gif|svg)$/.test(r.name));

  const report = {
    html: { kb: +(nav.transfer / KB).toFixed(1) },
    js: {
      files: js.length,
      kb: +(sum(js) / KB).toFixed(1),
      uncompressedKb: +(js.reduce((s, r) => s + r.body, 0) / KB).toFixed(1),
    },
    css: { files: css.length, kb: +(sum(css) / KB).toFixed(1) },
    fonts: { files: fonts.length, kb: +(sum(fonts) / KB).toFixed(1) },
    images: { files: images.length, kb: +(sum(images) / KB).toFixed(1) },
    total: { kb: +((nav.transfer + sum(resources)) / KB).toFixed(1) },
  };
  mkdirSync("test-results", { recursive: true });
  writeFileSync("test-results/attract-weight.json", `${JSON.stringify(report, null, 2)}\n`);
  console.log("Attract first load:", JSON.stringify(report));

  expect(images, "the attract screen draws everything in SVG").toHaveLength(0);
  expect(report.js.kb).toBeLessThan(350);
  for (const f of fonts) expect(f.transfer, f.name).toBeLessThan(120 * KB);
  expect(report.total.kb).toBeLessThan(800);
});
