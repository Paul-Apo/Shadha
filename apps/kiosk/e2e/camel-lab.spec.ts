import { CAMEL_PARTS } from "@shada/camel";
import { expect, test } from "@playwright/test";

test("the camel lab shows the artwork with every named part on a paired screen", async ({
  page,
}) => {
  await page.goto("/lab/camel");
  await expect(page.getByTestId("camel-lab")).toBeVisible();
  for (const part of CAMEL_PARTS) {
    await expect(page.locator(`#lg-${part}[data-part="${part}"]`), part).toHaveCount(1);
    // The live, animated camel uses the plain ids.
    await expect(page.getByTestId("live-camel").locator(`#${part}`), part).toHaveCount(1);
  }
  // The engine animates: the head moves on its own within a few seconds.
  const head = page.getByTestId("live-camel").locator("#head");
  const first = await head.getAttribute("transform");
  await expect.poll(() => head.getAttribute("transform")).not.toBe(first);
  await page.screenshot({ path: "test-results/camel-lab.png", fullPage: true });
});

test.describe("unpaired", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("the camel lab is not public", async ({ page }) => {
    const res = await page.goto("/lab/camel");
    expect(res?.status()).toBe(404);
    await expect(page.getByTestId("camel-lab")).toHaveCount(0);
  });
});
