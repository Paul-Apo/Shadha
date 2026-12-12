import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { EMOTIONS } from "@shada/shared";
import { expect, test, type Page } from "@playwright/test";

/**
 * The Motion and Rive camels side by side in the camel lab. Until a published
 * camel.riv is in public/camel/, the Rive stage must fall back to the Motion camel.
 */
const HAS_RIV = existsSync(new URL("../public/camel/camel.riv", import.meta.url));
const OUT = "test-results/camel-engines";

const motionStage = (page: Page) => page.getByTestId("live-camel");
const riveStage = (page: Page) => page.getByTestId("rive-camel");
const riveStatus = (page: Page) => riveStage(page).locator("[data-camel-engine]");
const button = (page: Page, name: string) =>
  page.getByTestId("camel-lab").getByRole("button", { name, exact: true });

/** Every request that leaves the kiosk's own origin. */
function offSiteRequests(page: Page): string[] {
  const seen: string[] = [];
  page.on("request", (req) => {
    const host = new URL(req.url()).hostname;
    if (!["localhost", "127.0.0.1"].includes(host) && !req.url().startsWith("data:")) {
      seen.push(req.url());
    }
  });
  return seen;
}

async function settled(page: Page) {
  await expect(riveStatus(page)).not.toHaveAttribute("data-camel-engine", "loading", {
    timeout: 15_000,
  });
}

test("the Rive runtime is self-hosted and nothing loads from a CDN", async ({ page }) => {
  const offSite = offSiteRequests(page);
  const wasm = await page.request.get("/camel/rive.wasm");
  expect(wasm.status()).toBe(200);
  expect(wasm.headers()["content-type"]).toContain("application/wasm");

  await page.goto("/lab/camel");
  await settled(page);
  await expect(riveStatus(page)).toHaveAttribute(
    "data-camel-engine",
    HAS_RIV ? "rive" : "fallback",
  );
  if (HAS_RIV) await expect(riveStage(page).locator("canvas")).toBeVisible();
  else await expect(riveStage(page).locator("#head")).toBeVisible();
  expect(offSite).toEqual([]);
});

test("the Rive stage falls back to the Motion camel when the WASM fails", async ({ page }) => {
  await page.route("**/camel/rive.wasm", (route) => route.abort());
  await page.route("**/camel/camel.riv", (route) =>
    route.fulfill({
      body: Buffer.from("RIVE\u0007\u0000"),
      contentType: "application/octet-stream",
    }),
  );
  await page.goto("/lab/camel");
  await settled(page);
  await expect(riveStatus(page)).toHaveAttribute("data-camel-engine", "fallback");
  await expect(riveStage(page).locator("#head")).toBeVisible();
});

test("the Rive stage falls back to the Motion camel when camel.riv is broken", async ({ page }) => {
  await page.route("**/camel/camel.riv", (route) =>
    route.fulfill({
      body: Buffer.concat([Buffer.from("RIVE"), Buffer.alloc(64, 0xff)]),
      contentType: "application/octet-stream",
    }),
  );
  await page.goto("/lab/camel");
  await settled(page);
  await expect(riveStatus(page)).toHaveAttribute("data-camel-engine", "fallback");
  await expect(riveStage(page).locator("#head")).toBeVisible();
});

test("both engines follow the same controls: each emotion, state and trigger", async ({ page }) => {
  test.setTimeout(120_000);
  mkdirSync(OUT, { recursive: true });
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/lab/camel");
  await settled(page);

  const shots: string[] = [];
  const shoot = async (name: string) => {
    await motionStage(page).screenshot({ path: `${OUT}/${name}-motion.png` });
    await riveStage(page).screenshot({ path: `${OUT}/${name}-rive.png` });
    shots.push(name);
  };

  for (const emotion of EMOTIONS) {
    await button(page, emotion).click();
    await expect(button(page, emotion)).toHaveAttribute("aria-pressed", "true");
    await page.waitForTimeout(900);
    await shoot(`emotion-${emotion}`);
  }
  await button(page, "idle").click();
  await button(page, "listening").click();
  await page.waitForTimeout(700);
  await shoot("listening");
  await button(page, "listening").click();
  await button(page, "fake speech").click();
  await page.waitForTimeout(700);
  await shoot("talking");
  await button(page, "fake speech").click();
  for (const [trigger, at] of [
    ["greet", 450],
    ["hop", 430],
    ["bow", 1100],
  ] as const) {
    await page.waitForTimeout(2400);
    await button(page, trigger).click();
    await page.waitForTimeout(at);
    await shoot(`trigger-${trigger}`);
  }
  expect(errors).toEqual([]);

  // One side-by-side sheet for review.
  const img = (f: string) =>
    `data:image/png;base64,${readFileSync(`${OUT}/${f}`).toString("base64")}`;
  const rows = shots
    .map(
      (n) =>
        `<div class="row"><b>${n}</b><img src="${img(`${n}-motion.png`)}"><img src="${img(`${n}-rive.png`)}"></div>`,
    )
    .join("");
  const sheet = await page.context().newPage();
  await sheet.setContent(
    `<style>body{margin:0;background:#efe4cc;font:16px sans-serif;display:grid;grid-template-columns:repeat(3,1fr)}.row{display:flex;align-items:center;gap:4px;padding:4px}b{width:110px}img{height:300px}</style>${rows}`,
  );
  await sheet.screenshot({ path: `${OUT}/side-by-side.png`, fullPage: true });
  await sheet.close();
});

test("Rive idle keeps the main thread free (10 s trace)", async ({ page, browser }) => {
  test.skip(!HAS_RIV, "needs a published public/camel/camel.riv");
  test.setTimeout(60_000);
  await page.goto("/lab/camel");
  await settled(page);
  await expect(riveStatus(page)).toHaveAttribute("data-camel-engine", "rive");
  mkdirSync(OUT, { recursive: true });
  await browser.startTracing(page, { path: `${OUT}/rive-idle-trace.json`, screenshots: false });
  const report = await page.evaluate(async () => {
    const long: number[] = [];
    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) long.push(Math.round(entry.duration));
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
  await browser.stopTracing();
  writeFileSync(`${OUT}/rive-idle-perf.json`, `${JSON.stringify(report, null, 2)}\n`);
  console.log("Rive camel idle (lab, both camels on screen), 10 s:", JSON.stringify(report));
  expect(report.longTasks).toEqual([]);
});
