// Checkout against the local Supabase and its SAMPLE seed (`pnpm db:test`).
import { checkoutResponseSchema, sessionResponseSchema } from "@shada/shared";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { createApp } from "../app.js";
import { createDb } from "../db/client.js";

const env = z
  .object({ SUPABASE_URL: z.url(), SUPABASE_SERVICE_ROLE_KEY: z.string().min(1) })
  .parse(process.env);
const db = createDb(env);
const TOKEN = "k".repeat(40);
const RECAP_BASE = "http://localhost:3000/r";
const app = createApp({ corsOrigins: [], kioskToken: TOKEN, recapBaseUrl: RECAP_BASE, db });

const MAKER_A = "00000000-0000-4000-a000-00000000000a";
// The operator can rename the sample stall in Studio.
const { data: stallA } = await db
  .from("makers")
  .select("display_name_en,stall_label")
  .eq("id", MAKER_A)
  .single()
  .throwOnError();
const MAKER_B = "00000000-0000-4000-a000-00000000000b";
const P1_A_120 = "00000000-0000-4000-b000-000000000001";
const P2_A_85 = "00000000-0000-4000-b000-000000000002";
const P3_A_60 = "00000000-0000-4000-b000-000000000003";
const P4_B_95 = "00000000-0000-4000-b000-000000000004";
const P6_UNAPPROVED = "00000000-0000-4000-b000-000000000006";

const sessionIds: string[] = [];

async function startSession(language: "en" | "ar" = "en"): Promise<string> {
  const res = await request(app)
    .post("/sessions")
    .set("x-kiosk-token", TOKEN)
    .send({ kioskId: "test-kiosk", language });
  const { sessionId } = sessionResponseSchema.parse(res.body);
  sessionIds.push(sessionId);
  return sessionId;
}

const checkout = (sessionId: string, items: unknown) =>
  request(app).post(`/sessions/${sessionId}/checkout`).set("x-kiosk-token", TOKEN).send({ items });

const orderNumber = (orderNo: string) => Number(orderNo.slice(3));

afterAll(async () => {
  await db.from("orders").delete().in("session_id", sessionIds);
  await db.from("sessions").delete().in("id", sessionIds);
});

describe("POST /sessions/:id/checkout", () => {
  it("commits checkout even when alert delivery fails", async () => {
    let calls = 0;
    const failing = createApp({
      corsOrigins: [],
      kioskToken: TOKEN,
      recapBaseUrl: RECAP_BASE,
      db,
      notifyOrder: async () => {
        calls++;
        throw new Error("push unavailable");
      },
    });
    const id = await startSession();
    await request(failing)
      .post("/sessions/" + id + "/checkout")
      .set("x-kiosk-token", TOKEN)
      .send({
        items: [
          { productId: P1_A_120, quantity: 1 },
          { productId: P4_B_95, quantity: 1 },
        ],
      })
      .expect(201);
    expect(calls).toBe(2);
  });
  it("needs the kiosk token", async () => {
    const id = await startSession();
    const res = await request(app)
      .post(`/sessions/${id}/checkout`)
      .send({ items: [{ productId: P1_A_120, quantity: 1 }] });
    expect(res.status).toBe(401);
  });

  it("splits a two-maker basket into one order per maker, with catalog prices", async () => {
    const id = await startSession();
    const res = await checkout(id, [
      { productId: P1_A_120, quantity: 1 },
      { productId: P4_B_95, quantity: 2 },
      { productId: P2_A_85, quantity: 1 },
      { productId: P1_A_120, quantity: 1 },
    ]);
    expect(res.status).toBe(201);
    const body = checkoutResponseSchema.parse(res.body);

    expect(body.totalAed).toBe(120 * 2 + 85 + 95 * 2);
    expect(body.orders.map((o) => o.maker.id)).toEqual([MAKER_A, MAKER_B]);
    const [a, b] = body.orders;
    expect(a).toMatchObject({
      maker: { displayName: stallA.display_name_en },
      totalAed: 325,
      items: [
        { productId: P1_A_120, quantity: 2, priceAed: 120, lineTotalAed: 240 },
        { productId: P2_A_85, quantity: 1, priceAed: 85, lineTotalAed: 85, name: "Sample Attar" },
      ],
    });
    expect(b).toMatchObject({ totalAed: 190, items: [{ productId: P4_B_95, quantity: 2 }] });
    for (const order of body.orders) expect(order.orderNo).toMatch(/^SH-\d{3,}$/);

    const { data: session } = await db
      .from("sessions")
      .select("recap_token, ended_at")
      .eq("id", id)
      .single();
    expect(body.recapUrl).toBe(`${RECAP_BASE}/${session?.recap_token}`);
    expect(session?.ended_at).not.toBeNull();

    const { data: orders } = await db
      .from("orders")
      .select("maker_id, total_aed, status")
      .eq("session_id", id)
      .order("maker_id");
    expect(orders).toEqual([
      { maker_id: MAKER_A, total_aed: 325, status: "pending" },
      { maker_id: MAKER_B, total_aed: 190, status: "pending" },
    ]);
  });

  it("numbers each maker's orders in sequence", async () => {
    const first = await checkout(await startSession(), [{ productId: P3_A_60, quantity: 1 }]);
    const second = await checkout(await startSession(), [{ productId: P3_A_60, quantity: 1 }]);
    const [n1, n2] = [first, second].map((r) =>
      orderNumber(checkoutResponseSchema.parse(r.body).orders[0]?.orderNo ?? ""),
    );
    expect(n2).toBe(Number(n1) + 1);
  });

  it("gives out unique numbers to checkouts running at the same time", async () => {
    const ids = await Promise.all(Array.from({ length: 5 }, () => startSession()));
    const results = await Promise.all(
      ids.map((id) => checkout(id, [{ productId: P2_A_85, quantity: 1 }])),
    );
    const numbers = results.map((r) => checkoutResponseSchema.parse(r.body).orders[0]?.orderNo);
    expect(new Set(numbers).size).toBe(5);
  });

  it("shows product names in the visit's language", async () => {
    const res = await checkout(await startSession("ar"), [{ productId: P2_A_85, quantity: 1 }]);
    expect(checkoutResponseSchema.parse(res.body).orders[0]?.items[0]?.name).toBe("عطر تجريبي");
  });

  it("only checks out once per visit", async () => {
    const id = await startSession();
    expect((await checkout(id, [{ productId: P2_A_85, quantity: 1 }])).status).toBe(201);
    const again = await checkout(id, [{ productId: P2_A_85, quantity: 1 }]);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe("session_ended");

    const { count } = await db
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("session_id", id);
    expect(count).toBe(1);
  });

  it("refuses an idle visit", async () => {
    const sixMinutesAgo = new Date(Date.now() - 6 * 60 * 1000).toISOString();
    const { data, error } = await db
      .from("sessions")
      .insert({ kiosk_id: "test-kiosk", started_at: sixMinutesAgo, last_active_at: sixMinutesAgo })
      .select("id")
      .single();
    if (error) throw error;
    sessionIds.push(data.id);
    const res = await checkout(data.id, [{ productId: P2_A_85, quantity: 1 }]);
    expect(res.status).toBe(409);
  });

  it("refuses unknown, unapproved and out-of-stock products, and places no order", async () => {
    const id = await startSession();
    for (const productId of [P6_UNAPPROVED, "00000000-0000-4000-b000-0000000000ff"]) {
      const res = await checkout(id, [{ productId, quantity: 1 }]);
      expect(res.status, productId).toBe(400);
    }

    await db.from("products").update({ in_stock: false }).eq("id", P3_A_60);
    try {
      const res = await checkout(id, [
        { productId: P2_A_85, quantity: 1 },
        { productId: P3_A_60, quantity: 1 },
      ]);
      expect(res.status).toBe(409);
      expect(res.body.error.code).toBe("out_of_stock");
    } finally {
      await db.from("products").update({ in_stock: true }).eq("id", P3_A_60);
    }

    const { count } = await db
      .from("orders")
      .select("id", { count: "exact", head: true })
      .eq("session_id", id);
    expect(count).toBe(0);
  });

  it.each([
    ["an empty basket", []],
    ["a zero quantity", [{ productId: P2_A_85, quantity: 0 }]],
    ["a huge quantity", [{ productId: P2_A_85, quantity: 500 }]],
    ["a price sent by the kiosk", [{ productId: P2_A_85, quantity: 1, priceAed: 1 }]],
  ])("handles %s", async (label, items) => {
    const id = await startSession();
    const res = await checkout(id, items);
    if (label === "a price sent by the kiosk") {
      // Extra fields are ignored: the price always comes from the catalog.
      expect(res.status).toBe(201);
      expect(res.body.orders[0].items[0].priceAed).toBe(85);
    } else {
      expect(res.status).toBe(400);
    }
  });

  it("returns 404 for an unknown session", async () => {
    const res = await checkout("00000000-0000-4000-8000-0000000000ff", [
      { productId: P2_A_85, quantity: 1 },
    ]);
    expect(res.status).toBe(404);
  });

  it("shows the order on the recap", async () => {
    const id = await startSession();
    const res = await checkout(id, [{ productId: P4_B_95, quantity: 3 }]);
    const token = checkoutResponseSchema.parse(res.body).recapUrl.split("/").pop();
    const recap = await request(app).get(`/recap/${token}`);
    expect(recap.body.products).toEqual([
      expect.objectContaining({ id: P4_B_95, orderedQuantity: 3 }),
    ]);
    expect(recap.body.makers[0].id).toBe(MAKER_B);
  });
});
