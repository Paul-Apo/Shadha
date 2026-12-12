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
    await admin.goto("/admin");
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
    const res = await fetch(verify, { redirect: "manual" });
    const callback = new URL(res.headers.get("location") ?? "");
    await admin.goto("about:blank");
    // An already-running local stack can still use the original port 3000 site URL.
    // Carry only the genuine Supabase fragment into this test's isolated kiosk.
    if (callback.origin === "http://127.0.0.1:3000") {
      console.warn(
        "Local Auth still uses the original site URL. Forwarding the verified fragment to the test port.",
      );
      await admin.goto(origin + "/admin" + callback.hash);
    } else {
      expect(callback.origin + callback.pathname).toBe(origin + "/admin");
      await admin.goto(callback.href);
    }
    await admin.getByRole("button", { name: "Products", exact: true }).click();
    await admin.getByLabel("Product name · EN").fill(name);
    await admin.getByLabel("Feature on the kiosk").check();
    await admin.getByLabel("Featured note · EN").fill("Sample highlight");
    await admin.getByRole("button", { name: "Save product" }).click();
    await expect(admin.getByRole("status").filter({ hasText: "Changes saved" })).toBeVisible();
    admin.once("dialog", (dialog) => dialog.accept());
    await admin.getByLabel("Approve for the camel").click();
    await expect(admin.getByLabel("Approve for the camel")).toBeChecked();
    await admin.screenshot({ path: "test-results/admin-product.jpg", quality: 85 });
    const k = kiosk(page, "en");
    await page.goto("/");
    await k.attract().tap();
    await expect(page.getByTestId("highlights")).toContainText("Sample highlight");
    await k.button(k.t("suggestion.everything")).tap();
    await k.openProduct({ en: name, ar: "قطعة" });
    await admin.getByRole("button", { name: "Sign out" }).click();
    await expect(admin.getByLabel("Email address")).toBeVisible();
  } finally {
    await studio.close();
    const lookup = await fixture("/rest/v1/maker_users?select=user_id&maker_id=eq." + maker);
    const users = z.array(z.object({ user_id: z.uuid() })).parse(await lookup.json());
    for (const user of users) await fixture("/auth/v1/admin/users/" + user.user_id, "DELETE");
    await fixture("/rest/v1/makers?id=eq." + maker, "DELETE");
  }
});
