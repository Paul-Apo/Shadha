import { expect, test } from "@playwright/test";

test.use({ storageState: { cookies: [], origins: [] } });

test("an unpaired browser gets 401 from the proxy and is sent to /pair", async ({
  page,
  request,
}) => {
  for (const path of ["/api/k/catalog/index", "/api/k/products", "/api/k/openapi.json"]) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(401);
    expect(await res.json()).toMatchObject({ error: { code: "unpaired" } });
  }
  const post = await request.post("/api/k/sessions", { data: { language: "en" } });
  expect(post.status()).toBe(401);

  await page.goto("/");
  await expect(page).toHaveURL(/\/pair$/);
});
