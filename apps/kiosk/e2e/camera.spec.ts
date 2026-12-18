import { expect, test, type Page } from "@playwright/test";
import { E2E_PIN, KIOSK_PORT } from "./constants";

// Chrome's fake camera: a moving test pattern and no permission prompt. The detector sometimes
// takes the pattern's circle for a face, so these tests don't depend on who it sees.
test.use({
  launchOptions: { args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] },
});

/** Counts every request for the camera, before the page's own scripts run. */
async function watchCamera(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { cameraAsked: number };
    w.cameraAsked = 0;
    const media = navigator.mediaDevices;
    const ask = media.getUserMedia.bind(media);
    media.getUserMedia = (constraints) => {
      if (constraints?.video) w.cameraAsked += 1;
      return ask(constraints);
    };
  });
  return () => page.evaluate(() => (window as unknown as { cameraAsked: number }).cameraAsked);
}

/** Records every request the page makes from now on. */
function recordRequests(page: Page) {
  const seen: Array<{ url: string; method: string }> = [];
  page.on("request", (r) => seen.push({ url: r.url(), method: r.method() }));
  return seen;
}

const local = (url: string) =>
  url.startsWith("data:") ||
  url.startsWith("blob:") ||
  new URL(url).origin === `http://localhost:${KIOSK_PORT}`;

test("the camera stays off by default and the kiosk works as before", async ({ page }) => {
  const asked = await watchCamera(page);
  await page.goto("/");
  await page.getByRole("button", { name: /Tap to talk/ }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByTestId("camera-note")).toHaveCount(0);
  expect(await asked()).toBe(0);
});

test("turned on by the operator, it shows the note and keeps everything on this screen", async ({
  browser,
}) => {
  // Its own pairing: the operator test uses up the shared pairing's PIN attempts on purpose.
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await page.goto("/pair");
  await page.getByLabel("PIN").fill(E2E_PIN);
  await page.getByRole("button", { name: "Pair screen" }).click();
  await expect(page.getByText("This screen is paired.")).toBeVisible();
  const asked = await watchCamera(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Tap to talk/ })).toBeVisible();
  const panel = page.getByRole("dialog", { name: "Operator panel" });
  await page.mouse.move(12, 12);
  await page.mouse.down();
  await expect(panel).toBeVisible({ timeout: 5500 });
  await page.mouse.up();
  await panel.getByLabel("Operator PIN").fill(E2E_PIN);
  await panel.getByRole("button", { name: "Unlock" }).click();
  const toggle = panel.getByLabel(/Camera presence/);
  await expect(toggle).not.toBeChecked();
  const requests = recordRequests(page);
  await toggle.check();
  await panel.getByRole("button", { name: "Close" }).click();

  await expect(page.getByTestId("camera-note")).toHaveText(
    "Camera only detects when someone is near. Nothing is recorded.",
  );
  // Closing the panel restarts the camera once (voice pauses while the panel is open).
  expect(await asked()).toBeGreaterThan(0);
  // Let it look for a while.
  await page.waitForTimeout(3000);
  expect(requests.filter((r) => !local(r.url))).toEqual([]);
  expect(requests.some((r) => r.url.endsWith("/vision/models/blaze_face_short_range.tflite"))).toBe(
    true,
  );
  await expect(page.getByTestId("camera-note")).toBeVisible();
  await context.close();
});

test("the eyes lab finds faces in the browser only and sends nothing", async ({ page }) => {
  await page.goto("/lab/eyes?camel=off");
  const requests = recordRequests(page);
  await page.getByRole("button", { name: "Start camera" }).click();
  await expect(page.getByTestId("eyes-camera")).toHaveText("running", { timeout: 30_000 });
  await expect(page.getByTestId("eyes-phase")).not.toHaveText("—");
  await page.waitForTimeout(2000);
  await expect(page.getByTestId("eyes-detection-cost")).toHaveText(/ms\/frame/);
  console.log("detection cost:", await page.getByTestId("eyes-detection-cost").textContent());
  expect(requests.filter((r) => !local(r.url))).toEqual([]);
  // Nothing is ever uploaded: the camera's frames never leave the tab.
  expect(requests.filter((r) => r.method !== "GET")).toEqual([]);
  expect(requests.map((r) => new URL(r.url).pathname)).toEqual(
    expect.arrayContaining([
      "/vision/wasm/vision_wasm_internal.js",
      "/vision/wasm/vision_wasm_internal.wasm",
      "/vision/models/blaze_face_short_range.tflite",
    ]),
  );
  await page.getByRole("button", { name: "Stop camera" }).click();
  await expect(page.getByTestId("eyes-camera")).toHaveText("off");
});
