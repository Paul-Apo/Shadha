import { expect, test } from "@playwright/test";
import { SAMPLE, kiosk, mockGuideOffline } from "./kiosk";

for (const lang of ["en", "ar"] as const) {
  test(`requests a trial only after an explicit tap (${lang})`, async ({ page }) => {
    const k = kiosk(page, lang);
    await mockGuideOffline(page);
    let requests = 0;
    await page.route("**/api/k/sessions/*/trials", (route) => {
      requests++;
      return route.fulfill({ status: 204 });
    });
    await page.goto("/");
    if (lang === "ar") await page.getByRole("button", { name: /Switch to Arabic/ }).tap();
    await k.attract().tap();
    await k.button(k.t("suggestion.gift")).tap();
    await k.openProduct(SAMPLE.attar);
    expect(requests).toBe(0);
    await k.button(k.t("trial.try")).tap();
    await expect(k.button(k.t("trial.requested"))).toBeDisabled();
    await expect(page.getByText(k.t("trial.sent"))).toBeVisible();
    expect(requests).toBe(1);
  });
}

test("requests a named tester directly even with chat unavailable", async ({ page }) => {
  const k = kiosk(page, "en");
  await mockGuideOffline(page);
  let requests = 0;
  await page.route("**/api/k/sessions/*/trials", (route) => {
    requests++;
    return route.fulfill({ status: 204 });
  });
  await page.goto("/");
  await k.attract().tap();
  await k.button(k.t("suggestion.gift")).tap();
  await k.openProduct(SAMPLE.attar);
  await k.button(k.t("product.back")).tap();
  const question = page.locator("#guide-question");
  await question.fill("Can you notify the maker? I want to try Sample Attar.");
  await question.press("Enter");
  await expect(k.button(k.t("trial.requested"))).toBeDisabled();
  expect(requests).toBe(1);
});
