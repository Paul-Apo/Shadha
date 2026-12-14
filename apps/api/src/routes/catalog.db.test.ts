// Catalog and maker endpoints against the local Supabase and its SAMPLE seed
// (`pnpm db:reset`, then `pnpm db:test`).
import {
  catalogIndexItemSchema,
  makerProfileSchema,
  productDetailSchema,
  productSummarySchema,
} from "@shada/shared";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { createApp } from "../app.js";
import { createDb } from "../db/client.js";

const env = z
  .object({ SUPABASE_URL: z.url(), SUPABASE_SERVICE_ROLE_KEY: z.string().min(1) })
  .parse(process.env);
const db = createDb(env);
const TOKEN = "k".repeat(40);
const app = createApp({
  corsOrigins: [],
  kioskToken: TOKEN,
  recapBaseUrl: "http://localhost:3000/r",
  db,
});

const get = (path: string) => request(app).get(path).set("x-kiosk-token", TOKEN);

const MAKER_A = "00000000-0000-4000-a000-00000000000a";
// The operator can rename the sample stall in Studio.
const { data: stallA } = await db
  .from("makers")
  .select("display_name_en,stall_label")
  .eq("id", MAKER_A)
  .single()
  .throwOnError();
const MAKER_B = "00000000-0000-4000-a000-00000000000b";
const PRODUCT_1 = "00000000-0000-4000-b000-000000000001";
const UNAPPROVED_PRODUCT = "00000000-0000-4000-b000-000000000006";

describe("auth", () => {
  it.each(["/catalog/index", "/products", `/products/${PRODUCT_1}`, `/makers/${MAKER_A}`])(
    "%s needs the kiosk token",
    async (path) => {
      const res = await request(app).get(path);
      expect(res.status).toBe(401);
    },
  );
});

describe("GET /catalog/index", () => {
  it("offers a localized summary without leaking drafts", async () => {
    const { body } = await get("/catalog/index?lang=ar&summary=true");
    expect(body.summary.makers).toContain("صانع تجريبي أ");
    expect(body.summary.categories.bakhoor).toBe(2);
    expect(body.summary.featured).toContainEqual(
      expect.objectContaining({
        name: "عطر تجريبي",
        featured_note: expect.stringContaining("عينة"),
      }),
    );
    expect(body.items.map((item: { id: string }) => item.id)).not.toContain(UNAPPROVED_PRODUCT);
  });
  it("lists every approved product with only the compact fields", async () => {
    const res = await get("/catalog/index");
    expect(res.status).toBe(200);
    const items = z.array(catalogIndexItemSchema.strict()).parse(res.body);
    expect(items).toHaveLength(7);
    expect(items.map((i) => i.id)).not.toContain(UNAPPROVED_PRODUCT);
  });

  it("uses Arabic names with ?lang=ar", async () => {
    const res = await get("/catalog/index?lang=ar");
    const item = res.body.find((i: { id: string }) => i.id === PRODUCT_1);
    expect(item.name).toBe("دهن عطر تجريبي ١");
  });
});

describe("GET /products", () => {
  it("returns summaries", async () => {
    const res = await get("/products");
    expect(res.status).toBe(200);
    const items = z.array(productSummarySchema.strict()).parse(res.body);
    expect(items).toHaveLength(7);
    expect(items[0]?.short_description).toMatch(/^SAMPLE —/);
  });

  it("filters by category, strength and maximum price", async () => {
    const bakhoor = await get("/products?category=bakhoor");
    expect(bakhoor.body).toHaveLength(2);

    const soft = await get("/products?strength=soft");
    expect(soft.body.map((p: { name: string }) => p.name)).toEqual(["Sample Attar"]);

    const cheap = await get("/products?max_price=60");
    expect(cheap.body.every((p: { price_aed: number }) => p.price_aed <= 60)).toBe(true);
    expect(cheap.body.map((p: { name: string }) => p.name).sort()).toEqual([
      "Sample Bakhoor 1",
      "Sample Craft Item",
    ]);
  });

  it("searches names and descriptions in either language, case-insensitively", async () => {
    const en = await get("/products?q=ATTAR");
    expect(en.body.map((p: { id: string }) => p.id)).toContain(
      "00000000-0000-4000-b000-000000000002",
    );

    const ar = await get(`/products?q=${encodeURIComponent("دخون")}&lang=ar`);
    expect(ar.body.map((p: { name: string }) => p.name)).toEqual(["دخون تجريبي"]);
  });

  it("treats search text literally", async () => {
    const res = await get(`/products?q=${encodeURIComponent("%,name_en.eq.x)")}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("combines filters", async () => {
    const res = await get("/products?category=perfume_oil&max_price=150");
    expect(res.body.map((p: { name: string }) => p.name)).toEqual(["Sample Perfume Oil 1"]);
  });

  it("rejects invalid filters", async () => {
    for (const query of ["category=candle", "strength=loud", "max_price=-5", "max_price=abc"]) {
      const res = await get(`/products?${query}`);
      expect(res.status, query).toBe(400);
      expect(res.body.error.code).toBe("invalid_request");
    }
  });
});

describe("GET /products/:id", () => {
  it("returns the full approved detail with FAQ and maker summary", async () => {
    const res = await get(`/products/${PRODUCT_1}`);
    expect(res.status).toBe(200);
    const detail = productDetailSchema.parse(res.body);
    expect(detail.how_to_use).toMatch(/^SAMPLE —/);
    expect(detail.size_label).toBe("12 ml");
    expect(detail.faq).toHaveLength(1);
    expect(detail.maker).toEqual({
      id: MAKER_A,
      display_name: stallA.display_name_en,
      stall_label: stallA.stall_label,
      is_sample: true,
    });
  });

  it.each([
    ["an unapproved product", UNAPPROVED_PRODUCT],
    ["an unknown product", "00000000-0000-4000-b000-0000000000ff"],
    ["a malformed id", "not-a-uuid"],
  ])("returns 404 for %s", async (_label, id) => {
    const res = await get(`/products/${id}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("not_found");
  });

  describe("with empty Arabic text", () => {
    let productId = "";

    beforeAll(async () => {
      const { data, error } = await db
        .from("products")
        .insert({
          maker_id: MAKER_A,
          name_en: "Sample Fallback Product",
          name_ar: "منتج تجريبي",
          category: "craft",
          description_en: "SAMPLE — English only description.",
          description_ar: "",
          price_aed: 10,
          approved_at: new Date().toISOString(),
          is_sample: true,
        })
        .select("id")
        .single();
      if (error) throw error;
      productId = data.id;
    });

    afterAll(async () => {
      if (productId) await db.from("products").delete().eq("id", productId);
    });

    it("falls back to English for the empty fields", async () => {
      const res = await get(`/products/${productId}?lang=ar`);
      expect(res.status).toBe(200);
      expect(res.body.name).toBe("منتج تجريبي");
      expect(res.body.description).toBe("SAMPLE — English only description.");
    });
  });
});

describe("GET /makers/:id", () => {
  it("returns the profile with only screen contacts", async () => {
    const res = await get(`/makers/${MAKER_A}`);
    expect(res.status).toBe(200);
    const profile = makerProfileSchema.parse(res.body);
    expect(profile.display_name).toBe(stallA.display_name_en);
    const { data } = await db
      .from("makers")
      .select("photo_url")
      .eq("id", MAKER_A)
      .single()
      .throwOnError();
    expect(profile.photo_url).toBe(
      z.object({ photo_url: z.url().nullable() }).parse(data).photo_url,
    );
    // Maker A's Instagram is switched on for the recap only.
    expect(profile.contacts).toEqual([
      { channel: "whatsapp", value: "+971500000000", label: "WhatsApp (sample)" },
    ]);
  });

  it("never shows contacts without consent", async () => {
    const res = await get(`/makers/${MAKER_B}`);
    expect(res.status).toBe(200);
    expect(res.body.contacts).toEqual([]);
  });

  it("returns the Arabic profile with ?lang=ar", async () => {
    const res = await get(`/makers/${MAKER_A}?lang=ar`);
    expect(res.body.display_name).toBe("صانع تجريبي أ");
  });

  it("returns 404 for an unknown or malformed id", async () => {
    expect((await get("/makers/00000000-0000-4000-a000-0000000000ff")).status).toBe(404);
    expect((await get("/makers/nope")).status).toBe(404);
  });
});
