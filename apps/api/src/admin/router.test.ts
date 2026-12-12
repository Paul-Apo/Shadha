import { randomUUID } from "node:crypto";
import { productEdit } from "@shada/shared";
import { expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../app.js";
import { createDb } from "../db/client.js";

function app(anonKey = "sb_publishable_test") {
  const url = "https://example.test";
  return createApp({
    db: createDb({ SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: randomUUID() }),
    kioskToken: randomUUID(),
    corsOrigins: [],
    recapBaseUrl: url,
    admin: { url, anonKey, origins: [] },
  });
}

it("rejects privileged credentials before serving any admin routes", () => {
  const claims = Buffer.from(JSON.stringify({ role: "service_role" })).toString("base64url");
  expect(() => app("header." + claims + ".signature")).toThrow();
  expect(() => app("sb_secret_test")).toThrow();
});

it("throttles link requests independently from the catalog", async () => {
  const api = request(app());
  for (let i = 0; i < 5; i++) await api.post("/admin/login").send({}).expect(400);
  await api.post("/admin/login").send({}).expect(429);
  await api.get("/admin/auth").expect(200);
});

it("limits anonymous attempts to access the admin catalog", async () => {
  const api = request(app());
  for (let i = 0; i < 90; i++) await api.get("/admin/catalog").expect(401);
  await api.get("/admin/catalog").expect(429);
});

it("keeps strength unchanged on a stock-only update", () => {
  expect(productEdit.partial().parse({ in_stock: false })).toEqual({ in_stock: false });
});
