import { expect, test } from "@playwright/test";
import { E2E_PIN } from "./constants";
test("only a paired screen can unlock the operator panel, and idle locks it", async ({
  page,
  browser,
  baseURL,
}) => {
  const unpaired = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  try {
    const denied = await unpaired.request.post(baseURL + "/api/operator", {
      data: { action: "unlock", pin: E2E_PIN },
    });
    expect(denied.status()).toBe(401);
  } finally {
    await unpaired.close();
  }
  await page.clock.install();
  await page.goto("/");
  await expect(page.getByRole("button", { name: /Tap to talk/ })).toBeVisible();
  const panel = page.getByRole("dialog", { name: "Operator panel" });
  async function hold() {
    await page.mouse.move(12, 12);
    await page.mouse.down();
    await expect(panel).toBeVisible({ timeout: 5500 });
    await page.mouse.up();
  }
  await page.mouse.click(12, 12);
  await expect(panel).not.toBeVisible();
  await hold();
  const pin = panel.getByLabel("Operator PIN");
  await pin.fill("000000");
  await panel.getByRole("button", { name: "Unlock" }).click();
  await expect(panel.getByRole("alert")).toHaveText("Wrong PIN");
  await pin.fill(E2E_PIN);
  await panel.getByRole("button", { name: "Unlock" }).click();
  await expect(panel.getByText("API · Ready", { exact: false })).toBeVisible();
  await panel.getByLabel("Voice enabled").uncheck();
  await panel.getByLabel("Sound mode").selectOption("quiet");
  await panel.getByRole("button", { name: "Reset session" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await panel.screenshot({ path: "test-results/operator.jpg", quality: 85 });
  await panel.getByRole("button", { name: "Close" }).click();
  await expect(panel).not.toBeVisible();
  await hold();
  await pin.fill(E2E_PIN);
  await panel.getByRole("button", { name: "Unlock" }).click();
  await expect(panel.getByLabel("Voice enabled")).not.toBeChecked();
  await expect(panel.getByLabel("Sound mode")).toHaveValue("quiet");
  await page.clock.fastForward(31000);
  await expect(panel).not.toBeVisible();

  // The first three attempts above count even after the panel closes.
  await hold();
  const unlock = panel.getByRole("button", { name: "Unlock" });
  for (const status of [403, 403, 429]) {
    await pin.fill("000000");
    const response = page.waitForResponse("**/api/operator");
    await unlock.click();
    expect((await response).status()).toBe(status);
  }
  await expect(panel.getByRole("alert")).toContainText("Too many attempts");
});
