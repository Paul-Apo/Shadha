// A whole visit, end to end, against the local Supabase and its SAMPLE seed
// (`pnpm db:test`): start → search → view → add → checkout → recap → reorder.
import {
  checkoutResponseSchema,
  productDetailSchema,
  productSummarySchema,
  recapResponseSchema,
  sessionResponseSchema,
} from "@shada/shared";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { createApp } from "./app.js";
import { createDb } from "./db/client.js";

const env = z
  .object({ SUPABASE_URL: z.url(), SUPABASE_SERVICE_ROLE_KEY: z.string().min(1) })
  .parse(process.env);
const db = createDb(env);
const TOKEN = "k".repeat(40);
const RECAP_BASE = "https://shada.example/r";
const app = createApp({ corsOrigins: [], kioskToken: TOKEN, recapBaseUrl: RECAP_BASE, db });

const kiosk = {
  get: (path: string) => request(app).get(path).set("x-kiosk-token", TOKEN),
  post: (path: string, body?: object) =>
    request(app)
      .post(path)
      .set("x-kiosk-token", TOKEN)
      .send(body ?? {}),
};

let sessionId: string | undefined;

afterAll(async () => {
  if (!sessionId) return;
  await db.from("orders").delete().eq("session_id", sessionId);
  await db.from("sessions").delete().eq("id", sessionId);
});

describe("a full visit", () => {
  it("goes from greeting to a WhatsApp reorder", async () => {
    // 1. The visitor walks up and the kiosk starts a visit.
    const started = await kiosk.post("/sessions", { kioskId: "stall-1", language: "en" });
    expect(started.status).toBe(201);
    const id = sessionResponseSchema.parse(started.body).sessionId;
    sessionId = id;

    // 2. "Do you have an attar?"
    const search = await kiosk.get("/products?q=attar&lang=en");
    expect(search.status).toBe(200);
    const [hit] = z.array(productSummarySchema).parse(search.body);
    expect(hit?.name).toBe("Sample Attar");
    const productId = hit?.id ?? "";

    // 3. The camel opens the product.
    const detail = await kiosk.get(`/products/${productId}?lang=en`);
    expect(detail.status).toBe(200);
    const product = productDetailSchema.parse(detail.body);
    expect(
      (await kiosk.post("/events", { sessionId: id, type: "product_viewed", productId })).status,
    ).toBe(204);

    // 4. Into the basket, twice.
    expect(
      (await kiosk.post("/events", { sessionId: id, type: "product_added", productId })).status,
    ).toBe(204);

    // 5. Checkout: the handoff slip and the QR code.
    const checkout = await kiosk.post(`/sessions/${id}/checkout`, {
      items: [{ productId, quantity: 2 }],
    });
    expect(checkout.status).toBe(201);
    const slip = checkoutResponseSchema.parse(checkout.body);
    expect(slip.orders).toHaveLength(1);
    expect(slip.orders[0]).toMatchObject({
      orderNo: expect.stringMatching(/^SH-\d{3,}$/),
      maker: { id: product.maker.id },
      totalAed: product.price_aed * 2,
    });
    expect(slip.totalAed).toBe(product.price_aed * 2);
    expect(slip.recapUrl.startsWith(`${RECAP_BASE}/`)).toBe(true);
    // The visit is over: the kiosk can't write to it any more.
    expect(
      (await kiosk.post("/events", { sessionId: id, type: "product_viewed", productId })).status,
    ).toBe(409);

    // 6. At home, the visitor scans the QR code and opens the recap.
    const recapToken = slip.recapUrl.slice(RECAP_BASE.length + 1);
    const opened = await request(app).get(`/recap/${recapToken}`);
    expect(opened.status).toBe(200);
    const recap = recapResponseSchema.parse(opened.body);
    expect(JSON.stringify(recap)).not.toContain(id);
    expect(recap.products).toEqual([
      expect.objectContaining({ id: productId, viewed: true, orderedQuantity: 2 }),
    ]);
    const [maker] = recap.makers;
    expect(maker?.id).toBe(product.maker.id);
    const reorderPath = maker?.reorderLinks[0]?.path ?? "";

    // 7. "Order again" opens WhatsApp with a ready-made message.
    const reorder = await request(app).get(reorderPath);
    expect(reorder.status).toBe(302);
    const location = new URL(String(reorder.headers.location));
    expect(location.origin).toBe("https://wa.me");
    expect(location.searchParams.get("text")).toContain("Sample Attar");

    // Everything was counted, anonymously.
    const { data: events } = await db
      .from("events")
      .select("type")
      .eq("session_id", id)
      .order("at");
    expect(events?.map((e) => e.type)).toEqual([
      "product_viewed",
      "product_added",
      "checkout",
      "recap_opened",
      "reorder_tap",
    ]);
  });
});
