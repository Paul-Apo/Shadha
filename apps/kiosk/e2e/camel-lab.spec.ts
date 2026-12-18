import { EMOTIONS } from "@shada/shared";
import { expect, test } from "@playwright/test";

/**
 * The 3D camel, in the lab (the kiosk's own camel is off in browser tests). Headless Chrome draws
 * WebGL in software, so this test waits generously and checks the camel loads, takes every
 * control and throws nothing; how it looks is reviewed by eye.
 */
test("the camel lab loads the 3D camel and drives it with every control", async ({ page }) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  // The model is hosted, not committed: without one served, there is no camel to test.
  const model = await page.request.get("/camel/camel.glb");
  test.skip(!model.ok(), "no camel model at /camel/camel.glb");
  await page.goto("/lab/camel");
  await expect(page.getByTestId("camel-lab")).toBeVisible();
  const camel = page.getByTestId("three-camel").locator("[data-camel-engine='three']");
  await expect(camel).toHaveAttribute("data-camel-status", "ready", { timeout: 120_000 });
  await expect(camel.locator("canvas")).toBeVisible();

  const button = (name: string) =>
    page.getByTestId("camel-lab").getByRole("button", { name, exact: true });
  for (const emotion of EMOTIONS) {
    await button(emotion).click();
    await expect(button(emotion)).toHaveAttribute("aria-pressed", "true", { timeout: 20_000 });
  }
  for (const name of ["listening", "fake speech", "greet", "hop", "bow"]) {
    await button(name).click();
  }
  // Camera presence: the head follows a visitor's position.
  await page.getByLabel("look x").fill("0.8");
  await page.getByLabel("look y").fill("-0.4");
  await button("ahead").click();
  await expect(camel).toHaveAttribute("data-camel-status", "ready");
  expect(errors).toEqual([]);
});

test.describe("unpaired", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("the camel lab is not public", async ({ page }) => {
    const res = await page.goto("/lab/camel");
    expect(res?.status()).toBe(404);
    await expect(page.getByTestId("camel-lab")).toHaveCount(0);
  });
});
