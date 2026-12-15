import { expect, test } from "@playwright/test";
import { kiosk, SAMPLE } from "./kiosk";

test("the side panel follows product mentions without a display command", async ({ page }) => {
  const k = kiosk(page, "en");
  let reply = "Try Sample Bukur two for 60 AED. Shall I add it to your basket?";
  await page.route("**/api/k/chat/text", (route) =>
    route.fulfill({ json: { reply, clientToolCalls: [] } }),
  );
  await page.goto("/");
  await k.attract().tap();
  const question = page.locator("#guide-question");
  const panel = page.getByTestId("highlights");
  await question.fill("What would you suggest for my home?");
  await question.press("Enter");
  await expect(panel.getByText(SAMPLE.bakhoor2.en, { exact: true })).toBeVisible();
  await expect(panel.getByRole("button")).toHaveCount(1);
  await k.openChat();
  const chat = page.locator("#chat-panel");
  await expect(chat).toContainText(/generations?|Emirati|majlis/i);
  await expect(chat).not.toContainText(/60 AED|Shall I add/);
  await k.closeChat();
  reply = "I recommend Sample Attar instead.";
  await question.fill("What could I wear?");
  await question.press("Enter");
  await expect(panel.getByText(SAMPLE.attar.en, { exact: true })).toBeVisible();
  await expect(panel.getByText(SAMPLE.bakhoor2.en, { exact: true })).toHaveCount(0);
  await k.openProduct(SAMPLE.attar);
});
