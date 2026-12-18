import { orderNotifier, trialNotifier } from "../notifications/orders.js";
import { vi } from "vitest";
import { randomUUID } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { adminCatalogSchema, productSchema, uploadResponse } from "@shada/shared";
import { beforeAll, afterAll, expect, it } from "vitest";
import request from "supertest";
import sharp from "sharp";
import { z } from "zod";
import { createApp } from "../app.js";
import { createDb } from "../db/client.js";

const env = z
  .object({
    SUPABASE_URL: z.url(),
    SUPABASE_SERVICE_ROLE_KEY: z.string(),
    SUPABASE_ANON_KEY: z.string(),
  })
  .parse(process.env);
const url = env.SUPABASE_URL,
  anonKey = env.SUPABASE_ANON_KEY;
if (!["127.0.0.1", "localhost"].includes(new URL(url).hostname))
  throw new Error("Local tests only");
const db = createDb(env);
const client = createClient(url, anonKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
const kioskToken = randomUUID();
const app = createApp({
  db,
  kioskToken,
  corsOrigins: [],
  recapBaseUrl: "https://example.test/r",
  admin: { url, anonKey, origins: [], pushKey: "sample" },
});
const a = randomUUID(),
  b = randomUUID(),
  pa = randomUUID(),
  pb = randomUUID(),
  channel = randomUUID(),
  session = randomUUID(),
  order = randomUUID(),
  kioskId = randomUUID();
const otherChannel = randomUUID(),
  question = randomUUID();
let user = "",
  jwt = "",
  recap = "";
const auth = () => ({ authorization: "Bearer " + jwt });
const kiosk = { "x-kiosk-token": kioskToken };
const edit = (path: string, body: object) =>
  request(app)
    .patch("/admin/" + path)
    .set(auth())
    .send(body);
const phone = "+971500000000";
beforeAll(async () => {
  const email = "admin-" + randomUUID() + "@example.test",
    password = randomUUID();
  const created = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (created.error) throw created.error;
  user = created.data.user.id;
  await db
    .from("makers")
    .insert(
      [a, b].map((id) => ({
        id,
        slug: "test-" + id,
        display_name_en: "Sample",
        display_name_ar: "عينة",
        is_sample: true,
      })),
    )
    .throwOnError();
  await db.from("maker_users").insert({ maker_id: a, user_id: user }).throwOnError();
  await db
    .from("products")
    .insert(
      [
        { id: pa, maker_id: a },
        { id: pb, maker_id: b },
      ].map((p) => ({
        ...p,
        name_en: "Sample",
        name_ar: "عينة",
        price_aed: 35,
        category: "craft",
        approved_at: new Date().toISOString(),
        is_sample: true,
      })),
    )
    .throwOnError();
  await db
    .from("maker_contacts")
    .insert(
      [
        { id: channel, maker_id: a },
        { id: otherChannel, maker_id: b },
      ].map((c) => ({
        ...c,
        value: phone,
        channel: "whatsapp",
        consent_at: new Date().toISOString(),
        show_on_screen: true,
        show_on_recap: true,
      })),
    )
    .throwOnError();
  await db
    .from("product_faq")
    .insert({
      id: question,
      product_id: pb,
      question_en: "Q",
      answer_en: "A",
      question_ar: "س",
      answer_ar: "ج",
    })
    .throwOnError();
  const visit = await db
    .from("sessions")
    .insert({ id: session, kiosk_id: kioskId })
    .select("recap_token")
    .single()
    .throwOnError();
  recap = z.object({ recap_token: z.string() }).parse(visit.data).recap_token;
  await db
    .from("orders")
    .insert({
      id: order,
      maker_id: a,
      session_id: session,
      order_no: "T-" + order,
      total_aed: 35,
      items: [{ product_id: pa, quantity: 1, price_aed: 35 }],
    })
    .throwOnError();
  const login = await client.auth.signInWithPassword({ email, password });
  if (login.error) throw login.error;
  jwt = login.data.session.access_token;
});
afterAll(async () => {
  await db.from("orders").delete().eq("id", order);
  await db.from("sessions").delete().eq("id", session);
  await db.from("makers").delete().in("id", [a, b]);
  if (user) await db.auth.admin.deleteUser(user);
});

it("rejects anonymous requests and isolates all four editable resources", async () => {
  await request(app).get("/admin/catalog").set(kiosk).expect(401);
  await request(app).get("/admin/catalog").set("authorization", "Bearer invalid").expect(401);
  const read = await request(app).get("/admin/catalog").set(auth()).expect(200);
  const data = adminCatalogSchema.parse(read.body);
  expect(data.makers.map((m) => m.id)).toEqual([a]);
  expect(data.products.map((p) => p.id)).toEqual([pa]);
  expect(data.faq).toEqual([]);
  expect(data.contacts.map((c) => c.id)).toEqual([channel]);
  await edit("makers/" + b, { bio_en: "test" }).expect(404);
  await edit("products/" + pb, { price_aed: 1 }).expect(404);
  await edit("products/" + pb + "/approval", { approved: false }).expect(404);
  await edit("contacts/" + otherChannel, {
    value: phone,
    label: "",
    consented: false,
    show_on_screen: false,
    show_on_recap: false,
  }).expect(404);
  await edit("faq/" + question, {
    question_en: "Q",
    answer_en: "A",
    question_ar: "س",
    answer_ar: "ج",
  }).expect(404);
  await request(app)
    .post("/admin/faq")
    .set(auth())
    .send({ product_id: pb, question_en: "Q", answer_en: "A", question_ar: "س", answer_ar: "ج" })
    .expect(400);
  await edit("products/" + pa, { maker_id: b }).expect(400);
  await edit("products/" + pb, { featured: true }).expect(404);
  await edit("products/" + pa, {
    featured: true,
    featured_note_en: "Maker pick",
    featured_note_ar: "مختار",
  }).expect(200);
  await edit("products/" + pa, { featured_note_en: "x".repeat(141) }).expect(400);
  await edit("products/" + pa, { size_label: "Small" }).expect(200);
  await edit("products/" + pa + "/approval", { approved: false }).expect(200);
  await request(app)
    .get("/products/" + pa)
    .set(kiosk)
    .expect(404);
  await edit("products/" + pa + "/approval", { approved: true }).expect(200);
  await request(app)
    .get("/products/" + pa)
    .set(kiosk)
    .expect(200);
});

it("revokes consent on the screen, existing recap and redirect and audits fields only", async () => {
  const screen = () =>
    request(app)
      .get("/makers/" + a)
      .set(kiosk);
  const page = () => request(app).get("/recap/" + recap);
  const redirect = () => request(app).get("/r/" + recap + "/reorder/" + a);
  expect((await screen().expect(200)).text).toContain(phone);
  expect((await page().expect(200)).text).toContain(phone);
  const card = () => request(app).get("/r/" + recap + "/vcard/" + a);
  expect((await card().expect(200)).text).toContain(phone);
  await redirect().expect(302);
  await edit("contacts/" + channel, {
    label: "Sample label",
    value: phone,
    show_on_screen: true,
    show_on_recap: true,
    consented: false,
  }).expect(200);
  expect((await screen().expect(200)).body.contacts).toEqual([]);
  expect((await page().expect(200)).body.makers[0]).toMatchObject({
    contacts: [],
    reorderLinks: [],
  });
  await redirect().expect(404);
  await card().expect(404);
  const audit = await db
    .from("audit_log")
    .select("*")
    .eq("actor_id", user)
    .eq("record_id", channel)
    .throwOnError();
  expect(audit.data).toContainEqual(
    expect.objectContaining({ maker_id: a, field: "consent_at", channel: "whatsapp" }),
  );
  expect(JSON.stringify(audit.data)).not.toContain(phone);
  expect(JSON.stringify(audit.data)).not.toContain("Sample label");
  expect((await client.from("audit_log").select("*")).error).toBeTruthy();
});

it("checks actual bytes and size, resizes photos, and enforces the folder policy", async () => {
  const png = await sharp({
    create: { width: 1500, height: 600, channels: 3, background: "white" },
  })
    .png()
    .toBuffer();
  const upload = (id: string, bytes: Buffer, mime = "image/png") =>
    request(app)
      .post("/admin/makers/" + id + "/image")
      .set(auth())
      .set("Content-Type", mime)
      .send(bytes);
  await upload(b, png).expect(404);
  await upload(a, png, "image/jpeg").expect(400);
  await upload(a, Buffer.from("not an image")).expect(400);
  await upload(a, Buffer.alloc(2097153)).expect(413);
  const foreign = await client.storage
    .from("product-images")
    .upload(b + "/" + randomUUID() + ".png", png, { contentType: "image/png" });
  expect(foreign.error).toBeTruthy();
  const result = await upload(a, png).expect(201);
  const link = uploadResponse.parse(result.body).url;
  try {
    const image = await fetch(link);
    expect(image.ok).toBe(true);
    expect(await sharp(Buffer.from(await image.arrayBuffer())).metadata()).toMatchObject({
      width: 1280,
      format: "webp",
    });
    await edit("makers/" + a, { photo_url: link }).expect(200);
    const load = async () =>
      (
        await request(app)
          .get("/recap/" + recap)
          .expect(200)
      ).text;
    expect(await load()).not.toContain(link);
    await edit("makers/" + a, { recap_photo: true }).expect(200);
    expect(await load()).toContain(link);
    await edit("makers/" + a, { recap_photo: false }).expect(200);
    expect(await load()).not.toContain(link);
  } finally {
    await db.storage.from("product-images").remove([a + "/" + link.split("/").at(-1)]);
  }
});

it("sends a trial to each device of the assigned maker only once without placing an order", async () => {
  const push = vi.fn().mockRejectedValue(new Error("device unavailable"));
  const notifyTrial = trialNotifier(
    db,
    {
      VAPID_PUBLIC_KEY: "public",
      VAPID_PRIVATE_KEY: "private",
      VAPID_SUBJECT: "mailto:test@example.test",
    },
    push,
  );
  if (!notifyTrial) throw new Error("Expected a trial notifier");
  const trialApp = createApp({
    db,
    kioskToken,
    corsOrigins: [],
    recapBaseUrl: "https://example.test/r",
    notifyTrial,
  });
  const sessionId = randomUUID();
  await db.from("sessions").insert({ id: sessionId, kiosk_id: kioskId }).throwOnError();
  const devices = [randomUUID(), randomUUID()].map((id) => ({
    endpoint: "https://fcm.googleapis.com/fcm/send/" + id,
    keys: { auth: "a".repeat(22), p256dh: "b".repeat(87) },
  }));
  const submit = (productId: string) =>
    request(trialApp)
      .post("/sessions/" + sessionId + "/trials")
      .set(kiosk)
      .send({ productId });
  try {
    for (const d of devices)
      await request(app)
        .post("/admin/alerts/" + a)
        .set(auth())
        .send(d)
        .expect(200);
    await submit(pb).expect(404);
    await submit(randomUUID()).expect(404);
    await request(trialApp)
      .post("/sessions/" + sessionId + "/trials")
      .set(kiosk)
      .send({ productId: pa, makerId: b })
      .expect(400);
    expect(push).not.toHaveBeenCalled();
    await Promise.all([submit(pa).expect(204), submit(pa).expect(204)]);
    await vi.waitFor(() => expect(push).toHaveBeenCalledTimes(2));
    for (const d of devices)
      expect(push).toHaveBeenCalledWith(
        d,
        "A visitor would like to try Sample. Please meet them at the counter.",
        expect.anything(),
      );
    const feed = await request(app)
      .get("/admin/orders/" + a)
      .set(auth())
      .expect(200);
    expect(feed.body.trials).toMatchObject([{ product_id: pa }]);
    expect(feed.text).not.toContain(sessionId);
    expect(
      (
        await request(app)
          .get("/admin/orders/" + b)
          .set(auth())
          .expect(200)
      ).body.trials,
    ).toEqual([]);
    expect(
      (await db.from("orders").select("id").eq("session_id", sessionId).throwOnError()).data,
    ).toEqual([]);
    await request(trialApp)
      .post("/sessions/" + sessionId + "/end")
      .set(kiosk)
      .expect(204);
    await submit(pa).expect(409);
    expect(push).toHaveBeenCalledTimes(2);
  } finally {
    for (const d of devices)
      await request(app)
        .post("/admin/alerts/" + a)
        .set(auth())
        .send({ remove: d.endpoint })
        .expect(200);
    await db.from("sessions").delete().eq("id", sessionId).throwOnError();
  }
});

it("restricts devices and order alerts to the maker, even across concurrent sync retries", async () => {
  const endpoint = "https://fcm.googleapis.com/fcm/send/" + randomUUID();
  const device = { endpoint, keys: { auth: "a".repeat(22), p256dh: "b".repeat(87) } };
  const register = (maker: string) =>
    request(app)
      .post("/admin/alerts/" + maker)
      .set(auth())
      .send(device);
  await register(b).expect(400);
  await register(a).expect(200);
  await register(a).expect(200);
  const list = (maker: string) =>
    request(app)
      .get("/admin/orders/" + maker)
      .set(auth());
  expect((await list(b).expect(200)).body.orders).toEqual([]);
  const own = await list(a).expect(200);
  expect(own.body.orders).toMatchObject([{ id: order, status: "pending" }]);
  expect(own.text).not.toContain(session);
  await edit("orders/" + b, { id: order, status: "ready" }).expect(409);
  const push = vi.fn().mockResolvedValue({});
  const email = vi.fn();
  const alert = orderNotifier(
    db,
    {
      VAPID_PUBLIC_KEY: "public",
      VAPID_PRIVATE_KEY: "private",
      VAPID_SUBJECT: "mailto:test@example.test",
    },
    push,
    email,
  );
  expect(alert).toBeDefined();
  const foreign = randomUUID();
  await db
    .from("orders")
    .insert({
      id: foreign,
      maker_id: b,
      session_id: session,
      order_no: "T-" + foreign,
      total_aed: 1,
      items: [{ product_id: pb, quantity: 1, price_aed: 1 }],
    })
    .throwOnError();
  try {
    await alert?.(foreign);
    expect(push).not.toHaveBeenCalled();
    await Promise.all([alert?.(order), alert?.(order)]);
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith(
      device,
      `New order T-${order} · 1 item · AED 35. Visitor coming to your counter.`,
      expect.anything(),
    );
    expect(email).not.toHaveBeenCalled();
    await edit("orders/" + a, { id: order, status: "ready" }).expect(200);
    await edit("orders/" + a, { id: order, status: "ready" }).expect(409);
    await edit("orders/" + a, { id: order, status: "cancelled" }).expect(400);
  } finally {
    await db.from("orders").delete().eq("id", foreign);
  }
});
it("preserves photo attribution through publication and clears it when a maker replaces the photo", async () => {
  const photo = db.storage.from("product-images").getPublicUrl(a + "/" + randomUUID() + ".webp")
    .data.publicUrl;
  const credit = {
    image_credit_author: "Sample photographer",
    image_credit_source: "Wikimedia Commons",
    image_credit_url: "https://commons.wikimedia.org/wiki/File:Attar(2).jpg",
    image_license: "CC BY-SA 4.0",
  };
  await db
    .from("products")
    .update({ ...credit, image_url: photo })
    .eq("id", pa)
    .throwOnError();
  await edit("products/" + pa, { image_credit_author: "Someone else" }).expect(400);
  await edit("products/" + pa, { image_url: photo }).expect(200);
  const detail = () =>
    request(app)
      .get("/products/" + pa)
      .set(kiosk)
      .expect(200);
  expect((await detail()).body).toMatchObject(credit);
  expect(
    (
      await request(app)
        .get("/recap/" + recap)
        .expect(200)
    ).body.products,
  ).toContainEqual(expect.objectContaining(credit));
  const replacement = db.storage
    .from("product-images")
    .getPublicUrl(a + "/" + randomUUID() + ".webp").data.publicUrl;
  await edit("products/" + pa, { image_url: replacement }).expect(200);
  expect((await detail()).body).toMatchObject({
    image_url: replacement,
    image_credit_author: null,
    image_credit_source: null,
    image_credit_url: null,
    image_license: null,
  });
});

it("lets a maker add a product to their own stall only, as a hidden draft", async () => {
  const add = (body: object) => request(app).post("/admin/products").set(auth()).send(body);
  const draft = {
    name_en: "New attar",
    name_ar: "عطر جديد",
    category: "craft",
    price_aed: 42.5,
    description_en: "A warm rose attar.",
    story_en: "My grandmother's attar.",
  };
  await request(app)
    .post("/admin/products")
    .send({ ...draft, maker_id: a })
    .expect(401);
  await add({ ...draft, maker_id: b }).expect(400);
  // Only name, category and price: it can't be created approved, featured or as a sample.
  await add({ ...draft, maker_id: a, approved_at: new Date().toISOString() }).expect(400);
  await add({ ...draft, maker_id: a, featured: true }).expect(400);
  await add({ ...draft, maker_id: a, name_en: " " }).expect(400);
  await add({ ...draft, maker_id: a, price_aed: -1 }).expect(400);
  // The camel needs a description and a story; the rest is optional.
  await add({ ...draft, maker_id: a, story_en: "" }).expect(400);
  await add({ ...draft, maker_id: a, description_en: " " }).expect(400);
  await add({ ...draft, maker_id: a, image_url: "https://example.test/x.webp" }).expect(400);

  const created = productSchema.parse((await add({ ...draft, maker_id: a }).expect(201)).body);
  expect(created).toMatchObject({
    ...draft,
    maker_id: a,
    approved_at: null,
    featured: false,
    is_sample: false,
  });
  const others = await db.from("products").select("id").eq("maker_id", b).throwOnError();
  expect(others.data).toEqual([{ id: pb }]);

  // Hidden from visitors until the maker approves it, then it is a normal product.
  await request(app)
    .get("/products/" + created.id)
    .set(kiosk)
    .expect(404);
  const full = productSchema.parse(
    (
      await add({
        ...draft,
        maker_id: a,
        name_en: "Full attar",
        story_ar: "عطر جدتي.",
        size_label: "12 ml",
        strength: "soft",
        occasions: ["Eid"],
        scent_notes: ["rose", "oud"],
        in_stock: false,
        how_to_use_en: "Dab on the wrist.",
      }).expect(201)
    ).body,
  );
  expect(full).toMatchObject({
    size_label: "12 ml",
    strength: "soft",
    occasions: ["Eid"],
    scent_notes: ["rose", "oud"],
    in_stock: false,
    approved_at: null,
  });
  await edit("products/" + created.id + "/approval", { approved: true }).expect(200);
  const shown = await request(app)
    .get("/products/" + created.id)
    .set(kiosk)
    .expect(200);
  expect(JSON.stringify(shown.body)).toContain("My grandmother's attar.");

  const read = adminCatalogSchema.parse(
    (await request(app).get("/admin/catalog").set(auth()).expect(200)).body,
  );
  expect(read.products.map((p) => p.id)).toContain(created.id);
  const audit = await db
    .from("audit_log")
    .select("field")
    .eq("actor_id", user)
    .eq("record_id", created.id)
    .throwOnError();
  expect(audit.data).toContainEqual({ field: "name_en" });

  // The database itself refuses a signed-in maker writing other columns or other stalls.
  const maker = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { authorization: "Bearer " + jwt } },
  });
  const direct = { ...draft, maker_id: a };
  expect(
    (await maker.from("products").insert({ ...direct, approved_at: "2026-01-01" })).error,
  ).toBeTruthy();
  expect((await maker.from("products").insert({ ...direct, is_sample: true })).error).toBeTruthy();
  expect((await maker.from("products").insert({ ...direct, featured: true })).error).toBeTruthy();
  expect((await maker.from("products").insert({ ...direct, maker_id: b })).error).toBeTruthy();
});
