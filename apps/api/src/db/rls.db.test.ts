// Row-level security tests against the local Supabase (`pnpm db:start`, then `pnpm db:test`).
// They rely on the SAMPLE seed in supabase/seed.sql.
import { randomUUID } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";

const env = z
  .object({
    SUPABASE_URL: z.url(),
    SUPABASE_ANON_KEY: z.string().min(1),
    SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
  })
  .parse(process.env);

const INSUFFICIENT_PRIVILEGE = "42501";

const MAKER_A = "00000000-0000-4000-a000-00000000000a";
const MAKER_B = "00000000-0000-4000-a000-00000000000b";
const MAKER_A_PRODUCTS = [
  "00000000-0000-4000-b000-000000000001",
  "00000000-0000-4000-b000-000000000002",
  "00000000-0000-4000-b000-000000000003",
];
const MAKER_B_PRODUCT = "00000000-0000-4000-b000-000000000004";

const TABLES = [
  "makers",
  "maker_contacts",
  "products",
  "product_faq",
  "sessions",
  "orders",
  "events",
  "maker_users",
] as const;

/** A column that exists in each table, so writes fail on permissions and not on the payload. */
const KEY_COLUMN: Record<(typeof TABLES)[number], string> = {
  makers: "id",
  maker_contacts: "id",
  products: "id",
  product_faq: "id",
  sessions: "id",
  orders: "id",
  events: "id",
  maker_users: "maker_id",
};

/** A one-column row with a random UUID, for write attempts that must be rejected. */
function randomRow(table: (typeof TABLES)[number]): Record<string, string> {
  return { [KEY_COLUMN[table]]: randomUUID() };
}

function client(key: string): SupabaseClient {
  return createClient(env.SUPABASE_URL, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

const service = client(env.SUPABASE_SERVICE_ROLE_KEY);
const anon = client(env.SUPABASE_ANON_KEY);

describe("anonymous access", () => {
  it.each(TABLES)("can't select from %s", async (table) => {
    const { data, error } = await anon.from(table).select("*");
    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
    expect(data).toBeNull();
  });

  it.each(TABLES)("can't insert into %s", async (table) => {
    const { error } = await anon.from(table).insert(randomRow(table));
    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it.each(TABLES)("can't update %s", async (table) => {
    const { error } = await anon
      .from(table)
      .update(randomRow(table))
      .not(KEY_COLUMN[table], "is", null);
    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });
});

describe("service role", () => {
  it.each(TABLES)("can read %s", async (table) => {
    const { error } = await service.from(table).select("*");
    expect(error).toBeNull();
  });

  it("sees all the seeded SAMPLE data", async () => {
    const counts = await Promise.all(
      (["makers", "products", "maker_contacts", "product_faq"] as const).map(async (table) => {
        const { count, error } = await service
          .from(table)
          .select("*", { count: "exact", head: true });
        expect(error).toBeNull();
        return [table, count];
      }),
    );
    expect(Object.fromEntries(counts)).toEqual({
      makers: 3,
      products: 8,
      maker_contacts: 5,
      product_faq: 2,
    });
  });
});

describe("a signed-in maker", () => {
  const email = `maker-a-${randomUUID()}@example.test`;
  const password = randomUUID();
  let userId = "";
  let maker: SupabaseClient;
  const sessionIds: string[] = [];

  beforeAll(async () => {
    const created = await service.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error) throw created.error;
    userId = created.data.user.id;

    const link = await service.from("maker_users").insert({ maker_id: MAKER_A, user_id: userId });
    if (link.error) throw link.error;

    maker = client(env.SUPABASE_ANON_KEY);
    const signIn = await maker.auth.signInWithPassword({ email, password });
    if (signIn.error) throw signIn.error;

    // One order for maker A and one for maker B.
    for (const makerId of [MAKER_A, MAKER_B]) {
      const session = await service
        .from("sessions")
        .insert({ kiosk_id: "test-kiosk" })
        .select("id")
        .single();
      if (session.error) throw session.error;
      sessionIds.push(session.data.id);
      const order = await service.from("orders").insert({
        session_id: session.data.id,
        maker_id: makerId,
        order_no: `T-${randomUUID().slice(0, 8)}`,
        items: [{ product_id: MAKER_A_PRODUCTS[0], quantity: 1, price_aed: 120 }],
        total_aed: 120,
      });
      if (order.error) throw order.error;
    }
  });

  afterAll(async () => {
    await service.from("orders").delete().in("session_id", sessionIds);
    await service.from("sessions").delete().in("id", sessionIds);
    if (userId) await service.auth.admin.deleteUser(userId);
    await service
      .from("products")
      .update({ size_label: "12 ml" })
      .eq("id", "00000000-0000-4000-b000-000000000001");
  });

  it("sees only their own products", async () => {
    const { data, error } = await maker.from("products").select("id, maker_id");
    expect(error).toBeNull();
    expect(data?.map((p) => p.id).sort()).toEqual([...MAKER_A_PRODUCTS].sort());
  });

  it("sees only their own maker profile, contacts and FAQ answers", async () => {
    const makers = await maker.from("makers").select("id");
    expect(makers.data?.map((m) => m.id)).toEqual([MAKER_A]);

    const contacts = await maker.from("maker_contacts").select("maker_id");
    expect(contacts.data?.length).toBe(2);
    expect(contacts.data?.every((c) => c.maker_id === MAKER_A)).toBe(true);

    const faq = await maker.from("product_faq").select("product_id");
    expect(faq.data?.map((f) => f.product_id)).toEqual([MAKER_A_PRODUCTS[0]]);
  });

  it("sees only their own orders", async () => {
    const { data, error } = await maker
      .from("orders")
      .select("maker_id,session_id")
      .in("session_id", sessionIds);
    expect(error).toBeNull();
    expect(data?.map((o) => o.maker_id)).toEqual([MAKER_A]);
  });

  it("can update their own product", async () => {
    const { data, error } = await maker
      .from("products")
      .update({ size_label: "15 ml" })
      .eq("id", MAKER_A_PRODUCTS[0])
      .select("size_label");
    expect(error).toBeNull();
    expect(data).toEqual([{ size_label: "15 ml" }]);
  });

  it("can't update another maker's product", async () => {
    const { data, error } = await maker
      .from("products")
      .update({ size_label: "changed" })
      .eq("id", MAKER_B_PRODUCT)
      .select("id");
    expect(error).toBeNull();
    expect(data).toEqual([]);

    const check = await service
      .from("products")
      .select("size_label")
      .eq("id", MAKER_B_PRODUCT)
      .single();
    expect(check.data?.size_label).toBe("100 g");
  });

  it("can't move a product to another maker", async () => {
    const { error } = await maker
      .from("products")
      .update({ maker_id: MAKER_B })
      .eq("id", MAKER_A_PRODUCTS[0]);
    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it("can't insert or delete products", async () => {
    const insert = await maker.from("products").insert({
      maker_id: MAKER_A,
      name_en: "x",
      name_ar: "x",
      category: "craft",
      price_aed: 1,
    });
    expect(insert.error?.code).toBe(INSUFFICIENT_PRIVILEGE);

    const del = await maker.from("products").delete().eq("id", MAKER_A_PRODUCTS[0]);
    expect(del.error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });

  it.each(["sessions", "events", "maker_users"] as const)("can't read %s", async (table) => {
    const { error } = await maker.from(table).select("*");
    expect(error?.code).toBe(INSUFFICIENT_PRIVILEGE);
  });
});

describe("a signed-in user who isn't linked to a maker", () => {
  const email = `stranger-${randomUUID()}@example.test`;
  const password = randomUUID();
  let userId = "";
  let stranger: SupabaseClient;

  beforeAll(async () => {
    const created = await service.auth.admin.createUser({ email, password, email_confirm: true });
    if (created.error) throw created.error;
    userId = created.data.user.id;
    stranger = client(env.SUPABASE_ANON_KEY);
    const signIn = await stranger.auth.signInWithPassword({ email, password });
    if (signIn.error) throw signIn.error;
  });

  afterAll(async () => {
    if (userId) await service.auth.admin.deleteUser(userId);
  });

  it.each(["makers", "maker_contacts", "products", "product_faq", "orders"] as const)(
    "sees nothing in %s",
    async (table) => {
      const { data, error } = await stranger.from(table).select("*");
      expect(error).toBeNull();
      expect(data).toEqual([]);
    },
  );
});
