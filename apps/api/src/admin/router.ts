import { randomUUID } from "node:crypto";
import express, { Router } from "express";
import { createClient } from "@supabase/supabase-js";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import {
  adminCatalogSchema,
  approvalEdit,
  contactEdit,
  faqEdit,
  imageLimit,
  makerContactSchema,
  newContact,
  newFaq,
  newProduct,
  productEdit,
  productSchema,
  profileEdit,
} from "@shada/shared";
import type { Db } from "../db/client.js";
import { HttpError, notFound } from "../http/errors.js";
import { resizeImage } from "./images.js";

import { studioOrders } from "./orders.js";
export interface AdminConfig {
  pushKey?: string;
  url: string;
  anonKey: string;
  origins: readonly string[];
}
const bucket = "product-images";
const denied = () => new HttpError(401, "unauthorized", "Sign in with a fresh link");
const invalid = () => new HttpError(400, "invalid_edit", "Check the fields and try again");
const idSchema = z.object({ id: z.uuid() });
const auth = { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false };

function saved(result: { error: unknown; data: unknown }) {
  if (result.error) throw invalid();
  if (!result.data) throw notFound();
  return idSchema.parse(result.data);
}
function validateImage(db: Db, makerId: string, url: string | null | undefined) {
  if (!url) return;
  const prefix = db.storage.from(bucket).getPublicUrl(makerId + "/").data.publicUrl;
  if (!url.startsWith(prefix) || !/^[-a-f0-9]+\.webp$/.test(url.slice(prefix.length)))
    throw invalid();
}

export function adminRouter(config: AdminConfig) {
  const routes = Router();
  const { url, anonKey, origins } = config;
  if (!anonKey.startsWith("sb_publishable_")) {
    const claims = JSON.parse(Buffer.from(anonKey.split(".")[1] ?? "", "base64url").toString());
    z.object({ role: z.literal("anon") }).parse(claims);
  }
  routes.use((_req, res, next) => {
    res.set("Cache-Control", "private, no-store");
    next();
  });
  routes.get("/auth", (_req, res) => {
    res.json({ url, anonKey });
  });
  routes.post("/login", rateLimit({ windowMs: 60000, limit: 5 }), async (req, res) => {
    const { email } = z.strictObject({ email: z.email().max(254) }).parse(req.body);
    const origin = req.get("origin");
    if (!origin || !origins.includes(origin)) throw new HttpError(403, "origin", "Unknown site");
    const client = createClient(url, anonKey, { auth });
    // Older local Auth stacks accept the loopback IP but redirect localhost back to port 3000.
    const alias = origin.replace("http://localhost:", "http://127.0.0.1:");
    const callback = url === "http://127.0.0.1:54321" && origins.includes(alias) ? alias : origin;
    const { error } = await client.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: false, emailRedirectTo: callback + "/admin" },
    });
    if (error && error.status === 429)
      throw new HttpError(429, "too_many_attempts", "Try again later");
    if (error && (!error.status || error.status >= 500))
      throw new HttpError(503, "unavailable", "Email unavailable");
    // Identical response for unknown and invited addresses.
    res.sendStatus(202);
  });
  routes.use(async (req, res, next) => {
    const jwt = /^Bearer ([^\s]+)$/.exec(req.get("authorization") ?? "")?.[1];
    if (!jwt) throw denied();
    const db = createClient(url, anonKey, {
      auth,
      global: { headers: { Authorization: "Bearer " + jwt } },
    });
    const { data, error } = await db.auth.getUser(jwt);
    if (error || !data.user) throw denied();
    res.locals.userDb = db;
    res.locals.makerUser = data.user.id;
    next();
  });
  routes.use(studioOrders(config.pushKey));
  const scoped = (res: express.Response): Db => res.locals.userDb as Db;
  routes.get("/catalog", async (_req, res) => {
    const db = scoped(res);
    const [makers, products, contacts, faq] = await Promise.all(
      ["makers", "products", "maker_contacts", "product_faq"].map((table) =>
        db.from(table).select("*").order("created_at").order("id"),
      ),
    );
    if (
      !makers ||
      !products ||
      !contacts ||
      !faq ||
      makers.error ||
      products.error ||
      contacts.error ||
      faq.error
    )
      throw new HttpError(503, "unavailable", "Catalog unavailable");
    res.json(
      adminCatalogSchema.parse({
        makers: makers.data,
        products: products.data,
        contacts: contacts.data,
        faq: faq.data,
      }),
    );
  });
  routes.patch("/makers/:id", async (req, res) => {
    const db = scoped(res),
      { id } = idSchema.parse(req.params);
    const patch = profileEdit.partial().parse(req.body);
    validateImage(db, id, patch.photo_url);
    res.json(saved(await db.from("makers").update(patch).eq("id", id).select("id").maybeSingle()));
  });
  routes.post("/products", async (req, res) => {
    // Row-level security only lets makers add products to their own stall.
    const db = scoped(res);
    const product = newProduct.parse(req.body);
    validateImage(db, product.maker_id, product.image_url);
    const result = await db.from("products").insert(product).select("*").single();
    if (result.error || !result.data) throw invalid();
    res.status(201).json(productSchema.parse(result.data));
  });
  routes.patch("/products/:id", async (req, res) => {
    const db = scoped(res),
      { id } = idSchema.parse(req.params);
    const patch = productEdit.partial().parse(req.body);
    if (patch.image_url) {
      const current = await db.from("products").select("maker_id").eq("id", id).maybeSingle();
      if (!current.data) throw notFound();
      validateImage(
        db,
        z.object({ maker_id: z.uuid() }).parse(current.data).maker_id,
        patch.image_url,
      );
    }
    res.json(
      saved(await db.from("products").update(patch).eq("id", id).select("id").maybeSingle()),
    );
  });
  for (const [path, table] of [
    ["products", "products"],
    ["faq", "product_faq"],
  ] as const) {
    routes.patch("/" + path + "/:id/approval", async (req, res) => {
      const { id } = idSchema.parse(req.params);
      const { approved } = approvalEdit.parse(req.body);
      res.json(
        saved(
          await scoped(res)
            .from(table)
            .update({ approved_at: approved ? new Date().toISOString() : null })
            .eq("id", id)
            .select("id")
            .maybeSingle(),
        ),
      );
    });
  }
  routes.post("/faq", async (req, res) => {
    res.json(
      saved(
        await scoped(res).from("product_faq").insert(newFaq.parse(req.body)).select("id").single(),
      ),
    );
  });
  routes.patch("/faq/:id", async (req, res) => {
    const { id } = idSchema.parse(req.params);
    res.json(
      saved(
        await scoped(res)
          .from("product_faq")
          .update(faqEdit.parse(req.body))
          .eq("id", id)
          .select("id")
          .maybeSingle(),
      ),
    );
  });
  routes.post("/contacts", async (req, res) => {
    res.json(
      saved(
        await scoped(res)
          .from("maker_contacts")
          .insert(newContact.parse(req.body))
          .select("id")
          .single(),
      ),
    );
  });
  routes.patch("/contacts/:id", async (req, res) => {
    const db = scoped(res),
      { id } = idSchema.parse(req.params);
    const { consented, ...edit } = contactEdit.parse(req.body);
    const current = await db.from("maker_contacts").select("*").eq("id", id).maybeSingle();
    if (!current.data) throw notFound();
    const old = makerContactSchema.parse(current.data);
    const consent_at = consented
      ? (old.value === edit.value && old.consent_at) || new Date().toISOString()
      : null;
    res.json(
      saved(
        await db
          .from("maker_contacts")
          .update({
            ...edit,
            consent_at,
            show_on_screen: consented && edit.show_on_screen,
            show_on_recap: consented && edit.show_on_recap,
          })
          .eq("id", id)
          .select("id")
          .maybeSingle(),
      ),
    );
  });
  routes.post(
    "/makers/:id/image",
    express.raw({ type: "*/*", limit: imageLimit }),
    async (req, res) => {
      const { id } = idSchema.parse(req.params),
        db = scoped(res);
      const owner = await db.from("makers").select("id").eq("id", id).maybeSingle();
      if (!owner.data) throw notFound();
      const bytes = await resizeImage(req.body, req.get("content-type") ?? "");
      const images = db.storage.from(bucket);
      const path = id + "/" + randomUUID() + ".webp";
      const { error } = await images.upload(path, bytes, {
        contentType: "image/webp",
        upsert: false,
      });
      if (error) throw invalid();
      res.status(201).json({ url: images.getPublicUrl(path).data.publicUrl });
    },
  );
  return routes;
}
