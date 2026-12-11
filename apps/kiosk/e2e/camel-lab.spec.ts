import { CAMEL_PARTS } from "@shada/camel";
import { expect, test } from "@playwright/test";

test("the camel lab shows the artwork with every named part on a paired screen", async ({
  page,
}) => {
  await page.goto("/lab/camel");
  await expect(page.getByTestId("camel-lab")).toBeVisible();
  for (const part of CAMEL_PARTS) {
    await expect(page.locator(`#lg-${part}[data-part="${part}"]`), part).toHaveCount(1);
  }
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
