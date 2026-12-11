import { describe, expect, it } from "vitest";
import { emotionSchema } from "./emotion.js";
import { productSchema } from "./product.js";
import { orderSchema, sessionSchema } from "./session.js";

const NOW = "2026-12-11T09:00:00+00:00";

describe("emotionSchema", () => {
  it("accepts the seven camel emotions", () => {
    for (const e of ["idle", "happy", "laugh", "excited", "curious", "serious", "thinking"]) {
      expect(emotionSchema.parse(e)).toBe(e);
    }
  });

  it("rejects anything else", () => {
    expect(emotionSchema.safeParse("angry").success).toBe(false);
  });
});

describe("productSchema", () => {
  const base = {
    id: crypto.randomUUID(),
    maker_id: crypto.randomUUID(),
    name_en: "SAMPLE Oud Oil",
    name_ar: "عينة دهن عود",
    category: "perfume_oil",
    description_en: "SAMPLE — a placeholder product.",
    description_ar: "عينة",
    how_to_use_en: "",
    how_to_use_ar: "",
    price_aed: 120,
    size_label: "12 ml",
    story_en: "",
    story_ar: "",
  };

  it("parses a product and fills defaults", () => {
    const p = productSchema.parse(base);
    expect(p.scent_notes).toEqual([]);
    expect(p.occasions).toEqual([]);
    expect(p.in_stock).toBe(true);
    expect(p.approved_at).toBeNull();
    expect(p.is_sample).toBe(false);
  });

  it("rejects a negative price", () => {
    expect(productSchema.safeParse({ ...base, price_aed: -1 }).success).toBe(false);
  });

  it("rejects an unknown category", () => {
    expect(productSchema.safeParse({ ...base, category: "candle" }).success).toBe(false);
  });
});

describe("sessionSchema", () => {
  it("requires a 32-character hex recap token", () => {
    const session = {
      id: crypto.randomUUID(),
      started_at: NOW,
      last_active_at: NOW,
      language: "en",
      kiosk_id: "stall-1",
    };
    expect(sessionSchema.safeParse({ ...session, recap_token: "a".repeat(32) }).success).toBe(true);
    expect(sessionSchema.safeParse({ ...session, recap_token: "not-a-token" }).success).toBe(false);
  });
});

describe("orderSchema", () => {
  it("defaults the status to pending and needs at least one item", () => {
    const order = {
      id: crypto.randomUUID(),
      session_id: crypto.randomUUID(),
      maker_id: crypto.randomUUID(),
      order_no: "A-042",
      total_aed: 120,
      created_at: NOW,
    };
    const items = [{ product_id: crypto.randomUUID(), quantity: 1, price_aed: 120 }];
    expect(orderSchema.parse({ ...order, items }).status).toBe("pending");
    expect(orderSchema.safeParse({ ...order, items: [] }).success).toBe(false);
  });
});
