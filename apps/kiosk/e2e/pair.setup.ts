import { expect, test as setup } from "@playwright/test";
import { E2E_PIN } from "./constants";

/** Pairs the test browser once through the real /pair page and saves the cookie for the other tests. */
setup("pair the kiosk with the PIN", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveURL(/\/pair$/);

  await page.getByLabel("PIN").fill("000000");
  await page.getByRole("button", { name: "Pair screen" }).click();
  await expect(page.getByText("That PIN is not right.")).toBeVisible();

  await page.getByLabel("PIN").fill(E2E_PIN);
  await page.getByRole("button", { name: "Pair screen" }).click();
  await expect(page.getByText("This screen is paired.")).toBeVisible();

  const cookie = (await page.context().cookies()).find((c) => c.name === "shada_kiosk");
  expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: "Strict" });

  await page.getByRole("button", { name: "Open the kiosk" }).click();
  await expect(page.getByRole("button", { name: /Tap to talk/ })).toBeVisible();
  await page.context().storageState({ path: "test-results/.paired.json" });
});
