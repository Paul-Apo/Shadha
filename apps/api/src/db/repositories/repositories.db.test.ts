// Integration tests against the local Supabase and its SAMPLE seed
// (`pnpm db:reset`, then `pnpm db:test`).
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { createDb } from "../client.js";
import { DataError } from "../errors.js";
import {
  createSession,
  findRecapSession,
  getApprovedProduct,
  getMaker,
  getPublicContacts,
  listApprovedFaq,
  listApprovedProducts,
  listEventProductIds,
  listOrdersForSession,
  recordEvent,
  writeToActiveSession,
} from "./index.js";

const env = z
  .object({ SUPABASE_URL: z.url(), SUPABASE_SERVICE_ROLE_KEY: z.string().min(1) })
  .parse(process.env);
const db = createDb(env);

const MAKER_A = "00000000-0000-4000-a000-00000000000a";
// The operator can rename the sample stall in Studio.
const { data: stallA } = await db
  .from("makers")
  .select("display_name_en,stall_label")
  .eq("id", MAKER_A)
  .single()
  .throwOnError();
const MAKER_B = "00000000-0000-4000-a000-00000000000b";
const MAKER_C = "00000000-0000-4000-a000-00000000000c";
const PRODUCT_1 = "00000000-0000-4000-b000-000000000001";
const PRODUCT_WITH_UNAPPROVED_FAQ = "00000000-0000-4000-b000-000000000004";
const UNAPPROVED_PRODUCT = "00000000-0000-4000-b000-000000000006";

describe("products", () => {
  it("never returns unapproved products in a list", async () => {
    const products = await listApprovedProducts(db, "en");
    expect(products).toHaveLength(7);
    expect(products.map((p) => p.id)).not.toContain(UNAPPROVED_PRODUCT);
  });

  it("never returns an unapproved product by id", async () => {
    expect(await getApprovedProduct(db, UNAPPROVED_PRODUCT, "en")).toBeNull();
  });

  it("filters by maker, category and price", async () => {
    const makerA = await listApprovedProducts(db, "en", { makerId: MAKER_A });
    expect(makerA.every((p) => p.maker_id === MAKER_A)).toBe(true);
    expect(makerA).toHaveLength(3);

    const bakhoor = await listApprovedProducts(db, "en", { category: "bakhoor" });
    expect(bakhoor.map((p) => p.category)).toEqual(["bakhoor", "bakhoor"]);

    const cheap = await listApprovedProducts(db, "en", { maxPriceAed: 70 });
    expect(cheap.length).toBeGreaterThan(0);
    expect(cheap.every((p) => p.price_aed <= 70)).toBe(true);
  });

  it("returns English or Arabic fields, and both names", async () => {
    const en = await getApprovedProduct(db, PRODUCT_1, "en");
    const ar = await getApprovedProduct(db, PRODUCT_1, "ar");
    expect(en?.name).toBe("Sample Perfume Oil 1");
    expect(en?.description).toMatch(/^SAMPLE —/);
    expect(ar?.name).toBe("دهن عطر تجريبي ١");
    expect(ar?.description).toMatch(/^عينة —/);
    expect(ar?.names).toEqual({ en: "Sample Perfume Oil 1", ar: "دهن عطر تجريبي ١" });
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
          how_to_use_en: "SAMPLE — English only usage.",
          how_to_use_ar: "  ",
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

    it("falls back to English", async () => {
      const ar = await getApprovedProduct(db, productId, "ar");
      expect(ar?.name).toBe("منتج تجريبي");
      expect(ar?.description).toBe("SAMPLE — English only description.");
      expect(ar?.how_to_use).toBe("SAMPLE — English only usage.");
    });
  });
});

describe("FAQ", () => {
  it("returns approved answers, localised", async () => {
    const faq = await listApprovedFaq(db, PRODUCT_1, "ar");
    expect(faq).toHaveLength(1);
    expect(faq[0]?.answer).toMatch(/^عينة —/);
  });

  it("never returns unapproved answers", async () => {
    expect(await listApprovedFaq(db, PRODUCT_WITH_UNAPPROVED_FAQ, "en")).toEqual([]);
  });
});

describe("makers", () => {
  it("returns a localised profile", async () => {
    const maker = await getMaker(db, MAKER_A, "ar");
    expect(maker?.display_name).toBe("صانع تجريبي أ");
    expect(maker?.display_names.en).toBe(stallA.display_name_en);
    expect(maker?.is_sample).toBe(true);
  });

  it("returns null for an unknown maker", async () => {
    expect(await getMaker(db, "00000000-0000-4000-a000-0000000000ff", "en")).toBeNull();
  });
});

describe("contacts", () => {
  it("returns only the channels switched on and consented for each place", async () => {
    expect(await getPublicContacts(db, MAKER_A, "screen")).toEqual([
      { channel: "whatsapp", value: "+971500000000", label: "WhatsApp (sample)" },
    ]);
    const recap = await getPublicContacts(db, MAKER_A, "recap");
    expect(recap.map((c) => c.channel).sort()).toEqual(["instagram", "whatsapp"]);
  });

  it("never returns a contact without consent, even when switched on", async () => {
    expect(await getPublicContacts(db, MAKER_B, "screen")).toEqual([]);
    expect(await getPublicContacts(db, MAKER_B, "recap")).toEqual([]);
  });

  it("never returns a hidden contact, even with consent", async () => {
    expect(await getPublicContacts(db, MAKER_C, "screen")).toEqual([]);
    expect(await getPublicContacts(db, MAKER_C, "recap")).toEqual([]);
  });

  it("returns only public fields", async () => {
    const [contact] = await getPublicContacts(db, MAKER_A, "screen");
    expect(Object.keys(contact ?? {}).sort()).toEqual(["channel", "label", "value"]);
  });
});

describe("sessions, events and orders", () => {
  const sessionIds: string[] = [];

  afterAll(async () => {
    await db.from("sessions").delete().in("id", sessionIds);
  });

  it("creates a session with a recap token and finds it by that token", async () => {
    const session = await createSession(db, { language: "ar", kiosk_id: "test-kiosk" });
    sessionIds.push(session.id);
    expect(session.recap_token).toMatch(/^[0-9a-f]{32}$/);
    expect(session.language).toBe("ar");

    const found = await findRecapSession(db, session.recap_token, 90);
    expect(found.status === "ok" && found.session.id).toBe(session.id);
  });

  it("doesn't find an expired, unknown or malformed recap token", async () => {
    const session = await createSession(db, { language: "en", kiosk_id: "test-kiosk" });
    sessionIds.push(session.id);
    const in91Days = new Date(Date.parse(session.started_at) + 91 * 24 * 60 * 60 * 1000);

    expect((await findRecapSession(db, session.recap_token, 90, in91Days)).status).toBe("expired");
    expect((await findRecapSession(db, "0".repeat(32), 90)).status).toBe("not_found");
    expect((await findRecapSession(db, "not-a-token", 90)).status).toBe("not_found");
  });

  it("writes to an active session and refuses ended or inactive ones", async () => {
    const LIMIT = 5 * 60 * 1000;
    const session = await createSession(db, { language: "en", kiosk_id: "test-kiosk" });
    sessionIds.push(session.id);

    const switched = await writeToActiveSession(db, session.id, { language: "ar" }, LIMIT);
    expect(switched.status === "ok" && switched.session.language).toBe("ar");

    // Six minutes later the visit counts as inactive.
    const later = new Date(Date.now() + 6 * 60 * 1000);
    expect(
      (await writeToActiveSession(db, session.id, { language: "en" }, LIMIT, later)).status,
    ).toBe("ended");

    const ended = await writeToActiveSession(db, session.id, { end: true }, LIMIT);
    expect(ended.status === "ok" && ended.session.ended_at).not.toBeNull();
    expect((await writeToActiveSession(db, session.id, { end: true }, LIMIT)).status).toBe("ended");

    expect(
      (await writeToActiveSession(db, "00000000-0000-4000-c000-000000000000", {}, LIMIT)).status,
    ).toBe("not_found");
  });

  it("records anonymous events and rejects invalid ones", async () => {
    const session = await createSession(db, { language: "en", kiosk_id: "test-kiosk" });
    sessionIds.push(session.id);
    await recordEvent(db, {
      session_id: session.id,
      type: "product_viewed",
      product_id: PRODUCT_1,
      maker_id: null,
    });
    await recordEvent(db, {
      session_id: session.id,
      type: "reorder_tap",
      product_id: null,
      maker_id: MAKER_A,
    });

    const { data } = await db
      .from("events")
      .select("type, product_id, maker_id")
      .eq("session_id", session.id)
      .order("at");
    expect(data).toEqual([
      { type: "product_viewed", product_id: PRODUCT_1, maker_id: null },
      { type: "reorder_tap", product_id: null, maker_id: MAKER_A },
    ]);
    expect(await listEventProductIds(db, session.id, ["product_viewed"])).toEqual([PRODUCT_1]);

    await expect(
      recordEvent(db, {
        session_id: session.id,
        type: "visitor_phone" as "product_viewed",
        product_id: null,
        maker_id: null,
      }),
    ).rejects.toBeInstanceOf(DataError);
  });

  it("lists a session's orders", async () => {
    const session = await createSession(db, { language: "en", kiosk_id: "test-kiosk" });
    sessionIds.push(session.id);
    expect(await listOrdersForSession(db, session.id)).toEqual([]);
  });
});
