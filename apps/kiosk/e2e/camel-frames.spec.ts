import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { expect, test, type Page } from "@playwright/test";

/**
 * Records frames of every emotion, trigger and state from the camel lab, plus contact sheets
 * for review. Runs only with CAMEL_FRAMES=1; output in test-results/camel-frames.
 */
test.skip(!process.env.CAMEL_FRAMES, "set CAMEL_FRAMES=1 to record camel frames");
test.setTimeout(240_000);

const OUT = "test-results/camel-frames";
const FRAMES = 8;
const STEP_MS = 140;

type Clip = { x: number; y: number; width: number; height: number };

/** The camel's svg box, and a close-up of the head (viewBox 60–360 × 50–420). */
async function boxes(page: Page): Promise<{ full: Clip; head: Clip }> {
  const box = await page.getByTestId("live-camel").locator("svg").first().boundingBox();
  if (!box) throw new Error("no camel");
  const s = box.width / 600;
  return {
    full: box,
    head: { x: box.x + 60 * s, y: box.y + 50 * s, width: 300 * s, height: 370 * s },
  };
}

async function record(page: Page, name: string, start: () => Promise<void>) {
  const { full, head } = await boxes(page);
  await start();
  for (let i = 0; i < FRAMES; i++) {
    await page.screenshot({ path: `${OUT}/${name}-${i}.png`, clip: full });
    await page.screenshot({ path: `${OUT}/${name}-head-${i}.png`, clip: head });
    await page.waitForTimeout(STEP_MS);
  }
}

async function sheet(page: Page, names: string[], suffix: string, file: string) {
  const img = (n: string, i: number) =>
    `data:image/png;base64,${readFileSync(`${OUT}/${n}${suffix}-${i}.png`).toString("base64")}`;
  const rows = names
    .map(
      (n) =>
        `<div class="row"><b>${n}</b>${Array.from({ length: FRAMES }, (_, i) => `<img src="${img(n, i)}">`).join("")}</div>`,
    )
    .join("");
  const html = `<style>body{margin:0;background:#efe4cc;font:16px sans-serif}.row{display:flex;align-items:center;gap:4px;padding:4px}b{width:90px}img{height:${suffix ? 260 : 220}px}</style>${rows}`;
  const sheetPage = await page.context().newPage();
  await sheetPage.setContent(html);
  await sheetPage.screenshot({ path: `${OUT}/${file}`, fullPage: true });
  await sheetPage.close();
}

test("record camel frames", async ({ page }) => {
  mkdirSync(OUT, { recursive: true });
  await page.goto("/lab/camel");
  const button = (name: string) =>
    page.getByTestId("camel-lab").getByRole("button", { name, exact: true });
  await expect(button("idle")).toBeVisible();

  const emotions = ["idle", "happy", "laugh", "excited", "curious", "serious", "thinking"];
  for (const e of emotions) {
    await button("idle").click();
    await page.waitForTimeout(1300);
    await record(page, e, async () => {
      await button(e).click();
    });
  }
  await button("idle").click();
  await page.waitForTimeout(1300);

  await record(page, "listening", async () => button("listening").click());
  await button("listening").click();
  await record(page, "talking", async () => button("fake speech").click());
  await button("fake speech").click();
  await page.waitForTimeout(600);
  for (const t of ["greet", "hop", "bow"]) {
    await record(page, t, async () => button(t).click());
    await page.waitForTimeout(2400);
  }

  const states = ["listening", "talking", "greet", "hop", "bow"];
  await sheet(page, emotions, "", "sheet-emotions.png");
  await sheet(page, emotions, "-head", "sheet-emotions-head.png");
  await sheet(page, states, "", "sheet-states.png");
  await sheet(page, states, "-head", "sheet-states-head.png");
  writeFileSync(`${OUT}/README.txt`, "Frames every 140 ms after each change.\n");
});
