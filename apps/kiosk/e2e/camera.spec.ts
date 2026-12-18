import { expect, test, type Page } from "@playwright/test";
import { KIOSK_PORT } from "./constants";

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

test("with the camera refused, the kiosk works as before", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = () =>
      Promise.reject(new DOMException("Permission denied", "NotAllowedError"));
  });
  await page.goto("/");
  await page.getByRole("button", { name: /Tap to talk/ }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  expect(errors).toEqual([]);
});

test("with a camera, it watches quietly and keeps everything on this screen", async ({ page }) => {
  const asked = await watchCamera(page);
  const requests = recordRequests(page);
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Tap to talk/ })).toBeVisible();
  await expect.poll(asked).toBeGreaterThan(0);
  // Let it look for a while.
  await page.waitForTimeout(3000);
  expect(requests.filter((r) => !local(r.url))).toEqual([]);
  expect(requests.some((r) => r.url.endsWith("/vision/models/blaze_face_short_range.tflite"))).toBe(
    true,
  );
  // The kiosk never shows the camera's picture.
  await expect(page.locator("video")).toHaveCount(0);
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
