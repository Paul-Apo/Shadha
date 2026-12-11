import { expect, test } from "@playwright/test";
import { buyTwoItems } from "./flows";

for (const lang of ["en", "ar"] as const) {
  test(`buys two items from two makers by touch (${lang})`, async ({ page }) => {
    const events: string[] = [];
    page.on("request", (r) => {
      if (r.method() === "POST" && r.url().includes("/api/k/"))
        events.push(new URL(r.url()).pathname);
    });
    await buyTwoItems(page, lang);
    expect(events.filter((p) => p === "/api/k/sessions")).toHaveLength(1);
    expect(events.filter((p) => p === "/api/k/events").length).toBeGreaterThanOrEqual(4);
    expect(events.some((p) => p.endsWith("/checkout"))).toBe(true);
  });
}
