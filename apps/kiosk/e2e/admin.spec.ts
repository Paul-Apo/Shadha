import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { parseEnv } from "node:util";
import { test, expect } from "@playwright/test";
import { z } from "zod";
import { kiosk } from "./kiosk";
import { KIOSK_PORT } from "./constants";

// Only the fixture runs with local administrative credentials. Browser requests
// use the magic link and the invited maker's JWT.
const env = z
  .object({ SUPABASE_URL: z.url(), SUPABASE_SERVICE_ROLE_KEY: z.string().min(1) })
  .parse(parseEnv(readFileSync(new URL("../../api/.env", import.meta.url), "utf8")));
const base = new URL(env.SUPABASE_URL);
if (!["127.0.0.1", "localhost"].includes(base.hostname)) throw new Error("Local sample tests only");
const key = env.SUPABASE_SERVICE_ROLE_KEY;
async function fixture(path: string, method = "GET", body?: object) {
  const res = await fetch(new URL(path, base), {
    method,
    headers: { apikey: key, authorization: "Bearer " + key, "content-type": "application/json" },
    ...(body && { body: JSON.stringify(body) }),
  });
  if (!res.ok) throw new Error("Fixture request failed with " + res.status);
  return res;
}
const mailpit = "http://127.0.0.1:54324/api/v1";
async function mailLink(email: string) {
  const inbox = await fetch(mailpit + "/search?query=" + encodeURIComponent("to:" + email));
  const { messages } = z
    .object({ messages: z.array(z.object({ ID: z.string() })) })
    .parse(await inbox.json());
  if (!messages[0]) return null;
  const msg = await fetch(mailpit + "/message/" + messages[0].ID);
  const { Text, HTML } = z.object({ Text: z.string(), HTML: z.string() }).parse(await msg.json());
  const url = (HTML + " " + Text).match(/https?:\/\/[^\s"<]+\/auth\/v1\/verify\?[^\s"<]+/)?.[0];
  return url?.replaceAll("&amp;", "&") ?? null;
}

test("unpaired maker signs in from Mailpit and publishes an edit to the kiosk", async ({
  browser,
  page,
}) => {
  const visit = randomUUID();
  const maker = randomUUID(),
    product = randomUUID(),
    email = "studio-" + randomUUID() + "@example.test";
  const name = "Sample weave " + maker.slice(0, 6);
  const origin = "http://localhost:" + KIOSK_PORT;
  const studio = await browser.newContext({
    baseURL: origin,
    storageState: { cookies: [], origins: [] },
  });
  try {
    await fixture("/rest/v1/makers", "POST", {
      id: maker,
      slug: "studio-" + maker,
      display_name_en: "Sample studio",
      display_name_ar: "عينة",
      is_sample: true,
    });
    await fixture("/rest/v1/products", "POST", {
      id: product,
      maker_id: maker,
      name_en: "Draft weave",
      name_ar: "قطعة",
      price_aed: 12,
      category: "craft",
      is_sample: true,
    });
    execFileSync("pnpm", ["admin:invite", email, maker], {
      cwd: fileURLToPath(new URL("../../..", import.meta.url)),
      stdio: "pipe",
    });
    const admin = await studio.newPage();
    await admin.setViewportSize({ width: 360, height: 800 });
    await admin.goto("/admin");
    const manifest = await admin.request.get("/admin/manifest.webmanifest");
    expect(manifest.status()).toBe(200);
    expect(await manifest.json()).toMatchObject({
      scope: "/admin",
      display: "standalone",
      start_url: "/admin?orders=1",
    });
    const icon = await admin.request.get("/admin/icon/192");
    expect(icon.headers()["content-type"]).toBe("image/png");
    expect((await admin.request.get("/maker-alerts.js")).ok()).toBe(true);
    await expect(admin.locator("html")).toHaveAttribute("data-preset", "desktop");
    expect(await admin.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
    await admin.screenshot({ path: "test-results/studio/login.png", fullPage: true });
    await expect(admin.getByRole("link", { name: /Open local inbox/ })).toBeVisible();
    await admin.getByLabel("Email address").fill(email);
    await admin.getByRole("button", { name: "Send sign-in link" }).click();
    await expect(admin.getByRole("status")).toContainText("Check your inbox");
    let link: string | null = null;
    await expect
      .poll(async () => {
        link = await mailLink(email);
        return !!link;
      })
      .toBe(true);
    if (!link) throw new Error("Missing magic link");
    const verify = new URL(link);
    expect(verify.hostname).toMatch(/^(localhost|127\.0\.0\.1)$/);
    await admin.goto(verify.href);
    await expect(admin).toHaveURL(new RegExp("^http://127[.]0[.]0[.]1:" + KIOSK_PORT + "/admin"));
    await admin.getByRole("button", { name: "Products", exact: true }).click();
    const listed = admin.getByRole("listitem").filter({ hasText: "Draft weave" });
    await expect(listed).toContainText("Draft");
    // Editing happens in a pop-up, opened with one button.
    await admin.getByRole("button", { name: "Edit a product" }).click();
    const editor = admin.getByRole("dialog", { name: "Edit a product" });
    await editor.getByLabel("Product name · EN", { exact: true }).fill(name);
    await editor.getByLabel("Feature on the kiosk").check();
    await editor.getByLabel("Featured note · EN").fill("Sample highlight");
    await editor.getByRole("button", { name: "Save product" }).click();
    await expect(editor.getByRole("status").filter({ hasText: "Changes saved." })).toBeVisible();
    admin.once("dialog", (dialog) => dialog.accept());
    await editor.getByLabel("Approve for the camel").click();
    await expect(editor.getByLabel("Approve for the camel")).toBeChecked();
    await admin.screenshot({ path: "test-results/studio/edit-dialog.png" });
    await admin.screenshot({ path: "test-results/admin-product.jpg", quality: 85 });
    await editor.getByRole("button", { name: "Close" }).click();
    await expect(editor).toHaveCount(0);
    await expect(admin.getByRole("listitem").filter({ hasText: name })).toContainText("Published");
    const k = kiosk(page, "en");
    await page.goto("/");
    await k.attract().tap();
    await expect(page.getByTestId("highlights")).toHaveCount(0);
    await k.button(k.t("suggestion.everything")).tap();
    await expect(page.getByText("Sample highlight").first()).toBeVisible();
    await k.openProduct({ en: name, ar: "قطعة" });

    // The maker adds a new product with its details; it stays a hidden draft until approved.
    const added = "Sample saddle bag " + maker.slice(0, 6);
    const story = "Woven from my mother's pattern.";
    const adder = admin.getByRole("region", { name: "Add a product" });
    await adder.getByLabel("Product name · EN").fill(added);
    await adder.getByLabel("Product name · AR").fill("حقيبة");
    await adder.getByLabel(/^Category/).selectOption("craft");
    await adder.getByLabel(/^Price/).fill("95");
    await adder.getByLabel(/^Size/).fill("Large");
    await adder.getByLabel(/^Occasions/).fill("Travel, Gifts");
    await adder.getByLabel("Description · EN").fill("A camel-hair saddle bag.");
    // The story is required: without it the form doesn't send.
    await adder.getByRole("button", { name: "Add product" }).click();
    await expect(admin.getByRole("dialog")).toHaveCount(0);
    await adder.getByLabel("Product story · EN").fill(story);
    await admin.screenshot({ path: "test-results/studio/add-product.png", fullPage: true });
    await adder.getByRole("button", { name: "Add product" }).click();
    await expect(
      editor.getByRole("status").filter({ hasText: "Product added as a draft" }),
    ).toBeVisible();
    await expect(editor.getByLabel("Product name · EN", { exact: true })).toHaveValue(added);
    await expect(editor.getByLabel("Product story · EN")).toHaveValue(story);
    await expect(editor.getByLabel(/^Size/)).toHaveValue("Large");
    await expect(editor.getByLabel("Approve for the camel")).not.toBeChecked();
    admin.once("dialog", (dialog) => dialog.accept());
    await editor.getByLabel("Approve for the camel").click();
    await expect(editor.getByLabel("Approve for the camel")).toBeChecked();
    await editor.getByRole("button", { name: "Close" }).click();
    await expect(adder.getByLabel("Product name · EN")).toHaveValue("");
    await page.goto("/");
    await k.attract().tap();
    await k.button(k.t("suggestion.everything")).tap();
    await k.openProduct({ en: added, ar: "حقيبة" });
    await admin.getByRole("button", { name: "Orders", exact: true }).click();
    await expect(admin.getByText("No orders yet today.")).toBeVisible();
    await fixture("/rest/v1/sessions", "POST", { id: visit, kiosk_id: "sample" });
    await fixture("/rest/v1/orders", "POST", {
      maker_id: maker,
      session_id: visit,
      order_no: "TEST-123",
      total_aed: 20,
      items: [{ product_id: product, price_aed: 10, quantity: 2 }],
    });
    await expect(admin.getByText("TEST-123 · AED 20")).toBeVisible({ timeout: 15000 });
    await admin.getByRole("button", { name: "Ready", exact: true }).click();
    await expect(admin.getByText(/· ready$/)).toBeVisible();
    await admin.getByRole("button", { name: "Fulfilled", exact: true }).click();
    await expect(admin.getByText(/· fulfilled$/)).toBeVisible();
    expect(await admin.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      360,
    );
    await admin.screenshot({ path: "test-results/studio/orders.png", fullPage: true });
    await admin.getByRole("button", { name: "Sign out" }).click();
    await expect(admin.getByLabel("Email address")).toBeVisible();
  } finally {
    await studio.close();
    await fixture("/rest/v1/orders?session_id=eq." + visit, "DELETE");
    await fixture("/rest/v1/sessions?id=eq." + visit, "DELETE");
    const lookup = await fixture("/rest/v1/maker_users?select=user_id&maker_id=eq." + maker);
    const users = z.array(z.object({ user_id: z.uuid() })).parse(await lookup.json());
    for (const user of users) await fixture("/auth/v1/admin/users/" + user.user_id, "DELETE");
    await fixture("/rest/v1/makers?id=eq." + maker, "DELETE");
  }
});
