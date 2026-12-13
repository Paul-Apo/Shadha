import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] }, viewport: { width: 360, height: 800 } });
test("photo credits are public, bilingual and exclude unpublished stock", async ({ page }) => {
  const response = await page.goto("/credits");
  expect(response?.status()).toBe(200);
  await expect(page.getByRole("heading", { name: "Photo credits" })).toBeVisible();
  await expect(page.getByText("Sample Perfume Oil 2")).toHaveCount(0);
  for (const item of await page.getByRole("listitem").all()) {
    await expect(item.getByRole("img")).toBeVisible();
    await expect(item.getByRole("heading")).toBeVisible();
    if (await item.getByText(/Wikimedia Commons/).count()) {
      await expect(item.getByRole("link", { name: /Wikimedia Commons/ })).toHaveAttribute(
        "href",
        /^https:\/\/commons\.wikimedia\.org\/wiki\/File:/,
      );
      await expect(item.getByRole("link", { name: /CC BY-SA/ })).toHaveAttribute(
        "href",
        /^https:\/\/creativecommons\.org\/licenses\/by-sa\//,
      );
    }
  }
  await page.getByRole("link", { name: "العربية" }).click();
  await expect(page.getByRole("main")).toHaveAttribute("dir", "rtl");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
  ).toBeLessThanOrEqual(0);
});
