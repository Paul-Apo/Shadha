// Recap, reorder redirect and event endpoints against the local Supabase
// and its SAMPLE seed (`pnpm db:test`).
import { recapResponseSchema } from "@shada/shared";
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
  publicRateLimitPerMinute: 1000,
});

const MAKER_A = "00000000-0000-4000-a000-00000000000a";
const MAKER_B = "00000000-0000-4000-a000-00000000000b";
const MAKER_C = "00000000-0000-4000-a000-00000000000c";
const P1_MAKER_A = "00000000-0000-4000-b000-000000000001";
const P2_MAKER_A = "00000000-0000-4000-b000-000000000002"; // Sample Attar
const P4_MAKER_B = "00000000-0000-4000-b000-000000000004";
const P6_UNAPPROVED = "00000000-0000-4000-b000-000000000006";
const P7_MAKER_C = "00000000-0000-4000-b000-000000000007";

const sessionIds: string[] = [];

async function insertSession(fields: Record<string, unknown> = {}) {
  const { data, error } = await db
    .from("sessions")
    .insert({ kiosk_id: "test-kiosk", ...fields })
    .select("id, recap_token")
    .single();
  if (error) throw error;
  sessionIds.push(data.id);
  return data as { id: string; recap_token: string };
}

async function eventsFor(sessionId: string) {
  const { data, error } = await db
    .from("events")
    .select("type, product_id, maker_id")
    .eq("session_id", sessionId)
    .order("at");
  if (error) throw error;
  return data;
}

afterAll(async () => {
  await db.from("orders").delete().in("session_id", sessionIds);
  await db.from("sessions").delete().in("id", sessionIds);
});

describe("a visit's recap", () => {
  let visit: { id: string; recap_token: string };

  beforeAll(async () => {
    visit = await insertSession({ language: "en" });
    const events = [P1_MAKER_A, P4_MAKER_B, P7_MAKER_C, P6_UNAPPROVED].map((product_id) => ({
      session_id: visit.id,
      type: "product_viewed",
      product_id,
    }));
    const inserted = await db.from("events").insert(events);
    if (inserted.error) throw inserted.error;
    const order = await db.from("orders").insert({
      session_id: visit.id,
      maker_id: MAKER_A,
      order_no: `T-${visit.id.slice(0, 8)}`,
      items: [{ product_id: P2_MAKER_A, quantity: 2, price_aed: 85 }],
      total_aed: 170,
    });
    if (order.error) throw order.error;
  });

  it("returns the viewed and ordered approved products", async () => {
    const res = await request(app).get(`/recap/${visit.recap_token}`);
    expect(res.status).toBe(200);
    const recap = recapResponseSchema.parse(res.body);

    expect(recap.language).toBe("en");
    expect(recap.visitDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const byId = Object.fromEntries(recap.products.map((p) => [p.id, p]));
    expect(Object.keys(byId).sort()).toEqual(
      [P1_MAKER_A, P2_MAKER_A, P4_MAKER_B, P7_MAKER_C].sort(),
    );
    expect(byId[P1_MAKER_A]).toMatchObject({ viewed: true, orderedQuantity: 0 });
    expect(byId[P2_MAKER_A]).toMatchObject({
      viewed: false,
      orderedQuantity: 2,
      name: "Sample Attar",
    });
    expect(byId[P6_UNAPPROVED]).toBeUndefined();
  });

  it("shows only recap contacts with consent, and reorder links only for consented WhatsApp", async () => {
    const res = await request(app).get(`/recap/${visit.recap_token}`);
    const recap = recapResponseSchema.parse(res.body);
    const makers = Object.fromEntries(recap.makers.map((m) => [m.id, m]));

    expect(makers[MAKER_A]?.contacts.map((c) => c.channel).sort()).toEqual([
      "instagram",
      "whatsapp",
    ]);
    expect(makers[MAKER_A]?.reorderLinks).toEqual([
      { channel: "whatsapp", path: `/r/${visit.recap_token}/reorder/${MAKER_A}` },
    ]);
    // Maker B switched WhatsApp on but never consented; Maker C has everything switched off.
    expect(makers[MAKER_B]).toMatchObject({ contacts: [], reorderLinks: [] });
    expect(makers[MAKER_C]).toMatchObject({ contacts: [], reorderLinks: [] });
  });

  it("exports only current recap contacts and counts both maker actions", async () => {
    const url = (action: string, maker: string) => `/r/${visit.recap_token}/${action}/${maker}`;
    for (const id of [MAKER_B, MAKER_C])
      for (const action of ["vcard", "instagram"]) {
        const res = await request(app).get(url(action, id));
        expect(res.status).toBe(404);
        expect(res.headers.location).toBeUndefined();
      }
    const card = await request(app).get(url("vcard", MAKER_A));
    expect(card.status).toBe(200);
    expect(card.headers["cache-control"]).toContain("no-store");
    expect(card.text).toContain("NOTE:Met at Al Dhafra Festival via Shada");
    expect(card.text).toContain("TEL;TYPE=CELL:+971500000000");
    expect(card.text).not.toContain(visit.id);
    const ig = await request(app).get(url("instagram", MAKER_A));
    expect(ig.headers.location).toBe("https://www.instagram.com/sample_maker/");
    for (const type of ["instagram_tap", "vcard_saved"])
      expect(await eventsFor(visit.id)).toContainEqual({
        type,
        product_id: null,
        maker_id: MAKER_A,
      });
  });

  it("contains no session id or kiosk id", async () => {
    const res = await request(app).get(`/recap/${visit.recap_token}`);
    const body = JSON.stringify(res.body);
    expect(body).not.toContain(visit.id);
    expect(body).not.toContain("test-kiosk");
    expect(body).not.toMatch(/session/i);
  });

  it("is in Arabic with ?lang=ar", async () => {
    const res = await request(app).get(`/recap/${visit.recap_token}?lang=ar`);
    const recap = recapResponseSchema.parse(res.body);
    expect(recap.language).toBe("ar");
    expect(recap.products.find((p) => p.id === P2_MAKER_A)?.name).toBe("عطر تجريبي");
  });

  it("isn't indexed or cached", async () => {
    const res = await request(app).get(`/recap/${visit.recap_token}`);
    expect(res.headers["x-robots-tag"]).toContain("noindex");
    expect(res.headers["cache-control"]).toContain("no-store");
  });

  it("logs a recap_opened event", async () => {
    const before = (await eventsFor(visit.id)).filter((e) => e.type === "recap_opened").length;
    await request(app).get(`/recap/${visit.recap_token}`);
    const after = (await eventsFor(visit.id)).filter((e) => e.type === "recap_opened").length;
    expect(after).toBe(before + 1);
  });
});

describe("recap language", () => {
  it("defaults to the visit's language", async () => {
    const visit = await insertSession({ language: "ar" });
    const res = await request(app).get(`/recap/${visit.recap_token}`);
    expect(res.body.language).toBe("ar");
  });
});

describe("unknown and expired recaps", () => {
  it("returns 404 for an unknown or malformed token", async () => {
    expect((await request(app).get(`/recap/${"0".repeat(32)}`)).status).toBe(404);
    expect((await request(app).get("/recap/not-a-token")).status).toBe(404);
  });

  it("returns 410 Gone after RECAP_TTL_DAYS", async () => {
    const ninetyOneDaysAgo = new Date(Date.now() - 91 * 24 * 60 * 60 * 1000).toISOString();
    const old = await insertSession({
      started_at: ninetyOneDaysAgo,
      last_active_at: ninetyOneDaysAgo,
    });

    const recap = await request(app).get(`/recap/${old.recap_token}`);
    expect(recap.status).toBe(410);
    expect(recap.body.error.code).toBe("recap_expired");

    const reorder = await request(app).get(`/r/${old.recap_token}/reorder/${MAKER_A}`);
    expect(reorder.status).toBe(410);
  });
});

describe("GET /r/:token/reorder/:makerId", () => {
  let visit: { id: string; recap_token: string };

  beforeAll(async () => {
    visit = await insertSession({ language: "en" });
    const order = await db.from("orders").insert({
      session_id: visit.id,
      maker_id: MAKER_A,
      order_no: `T-${visit.id.slice(0, 8)}`,
      items: [{ product_id: P2_MAKER_A, quantity: 1, price_aed: 85 }],
      total_aed: 85,
    });
    if (order.error) throw order.error;
  });

  it("logs a reorder_tap event and redirects to WhatsApp with the ready message", async () => {
    const res = await request(app).get(`/r/${visit.recap_token}/reorder/${MAKER_A}`);
    expect(res.status).toBe(302);
    const location = String(res.headers.location);
    expect(location.startsWith("https://wa.me/")).toBe(true);
    expect(location).toBe(
      `https://wa.me/971500000000?text=${encodeURIComponent(
        "Salam! I bought Sample Attar at Al Dhafra Festival through Shada and would like to reorder.",
      )}`,
    );

    const events = await eventsFor(visit.id);
    expect(events).toContainEqual({ type: "reorder_tap", product_id: null, maker_id: MAKER_A });
  });

  it("uses the generic message when nothing was ordered from that maker", async () => {
    const browsing = await insertSession({ language: "ar" });
    const res = await request(app).get(`/r/${browsing.recap_token}/reorder/${MAKER_A}`);
    expect(res.status).toBe(302);
    const text = decodeURIComponent(
      new URL(String(res.headers.location)).searchParams.get("text") ?? "",
    );
    expect(text).toBe("السلام عليكم! تعرّفت عليكم في مهرجان الظفرة عبر شذى وأرغب في الطلب.");
  });

  it("refuses makers without a consented WhatsApp contact, and logs nothing", async () => {
    for (const makerId of [MAKER_B, MAKER_C]) {
      const res = await request(app).get(`/r/${visit.recap_token}/reorder/${makerId}`);
      expect(res.status, makerId).toBe(404);
    }
    const events = await eventsFor(visit.id);
    expect(events.filter((e) => e.maker_id === MAKER_B || e.maker_id === MAKER_C)).toEqual([]);
  });

  it("blocks open-redirect attempts", async () => {
    const attempts = [
      `/r/${visit.recap_token}/reorder/${encodeURIComponent("https://evil.example")}`,
      `/r/${visit.recap_token}/reorder/%2F%2Fevil.example`,
      `/r/${visit.recap_token}/reorder/00000000-0000-4000-a000-0000000000ff`,
    ];
    for (const path of attempts) {
      const res = await request(app).get(path);
      expect(res.status, path).toBe(404);
      expect(res.headers.location).toBeUndefined();
    }

    const withParams = await request(app).get(
      `/r/${visit.recap_token}/reorder/${MAKER_A}?to=https://evil.example&url=//evil.example`,
    );
    expect(String(withParams.headers.location).startsWith("https://wa.me/")).toBe(true);
  });
});

describe("rate limiting", () => {
  it("limits the public recap routes per IP", async () => {
    const limited = createApp({
      corsOrigins: [],
      kioskToken: TOKEN,
      recapBaseUrl: "http://localhost:3000/r",
      db,
      publicRateLimitPerMinute: 2,
    });
    const token = "0".repeat(32);
    expect((await request(limited).get(`/recap/${token}`)).status).toBe(404);
    expect((await request(limited).get(`/recap/${token}`)).status).toBe(404);
    expect((await request(limited).get(`/recap/${token}`)).status).toBe(429);
  });
});

describe("POST /events", () => {
  const post = (body: unknown) =>
    request(app)
      .post("/events")
      .set("x-kiosk-token", TOKEN)
      .send(body as object);

  it("needs the kiosk token", async () => {
    const res = await request(app).post("/events").send({});
    expect(res.status).toBe(401);
  });

  it("records a product event with its maker, and nothing about the visitor", async () => {
    const visit = await insertSession();
    const res = await post({ sessionId: visit.id, type: "product_viewed", productId: P4_MAKER_B });
    expect(res.status).toBe(204);

    const { data } = await db.from("events").select("*").eq("session_id", visit.id);
    expect(data).toHaveLength(1);
    expect(Object.keys(data?.[0] ?? {}).sort()).toEqual([
      "at",
      "id",
      "maker_id",
      "product_id",
      "session_id",
      "type",
    ]);
    expect(data?.[0]).toMatchObject({
      type: "product_viewed",
      product_id: P4_MAKER_B,
      maker_id: MAKER_B,
    });
  });

  it("needs a product", async () => {
    const visit = await insertSession();
    expect((await post({ sessionId: visit.id, type: "product_added" })).status).toBe(400);
  });

  it("rejects event types the kiosk may not send", async () => {
    const visit = await insertSession();
    for (const type of ["checkout", "reorder_tap", "recap_opened", "visitor_phone"]) {
      const res = await post({ sessionId: visit.id, type, productId: P4_MAKER_B });
      expect(res.status, type).toBe(400);
    }
  });

  it("rejects unknown or unapproved products", async () => {
    const visit = await insertSession();
    for (const productId of [P6_UNAPPROVED, "00000000-0000-4000-b000-0000000000ff"]) {
      const res = await post({ sessionId: visit.id, type: "product_viewed", productId });
      expect(res.status, productId).toBe(400);
    }
  });

  it("returns 404 for an unknown session and 409 for an ended one", async () => {
    const missing = await post({
      sessionId: "00000000-0000-4000-8000-0000000000ff",
      type: "product_viewed",
      productId: P4_MAKER_B,
    });
    expect(missing.status).toBe(404);

    const visit = await insertSession();
    await request(app).post(`/sessions/${visit.id}/end`).set("x-kiosk-token", TOKEN);
    const ended = await post({
      sessionId: visit.id,
      type: "product_viewed",
      productId: P4_MAKER_B,
    });
    expect(ended.status).toBe(409);
    expect(ended.body.error.code).toBe("session_ended");
  });
});
