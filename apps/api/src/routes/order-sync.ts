import { queueAlert, type NotifyOrder } from "../notifications/orders.js";
import {
  langQuerySchema,
  shorten,
  snapshotSchema,
  syncOrderSchema,
  createSessionRequestSchema,
} from "@shada/shared";
import { Router } from "express";
import { z } from "zod";
import { priceBasket } from "../checkout/price-basket.js";
import type { Db } from "../db/client.js";
import { assertNoError } from "../db/parse.js";
import {
  getMaker,
  getPublicContacts,
  listApprovedFaq,
  listApprovedProducts,
} from "../db/repositories/index.js";
import { HttpError, notFound } from "../http/errors.js";

const requestSchema = syncOrderSchema.extend({ kioskId: createSessionRequestSchema.shape.kioskId });
export function orderSyncRouter(db: Db, notify?: NotifyOrder): Router {
  const router = Router();
  router.get("/offline/catalog", async (req, res) => {
    const { lang } = langQuerySchema.parse(req.query);
    const products = await listApprovedProducts(db, lang);
    const makers = await Promise.all(
      [...new Set(products.map((p) => p.maker_id))].map(async (id) => {
        const [maker, contacts, recapContacts] = await Promise.all([
          getMaker(db, id, lang),
          getPublicContacts(db, id, "screen"),
          getPublicContacts(db, id, "recap"),
        ]);
        if (!maker) throw notFound("Maker not found");
        return { ...maker, contacts, recapContacts };
      }),
    );
    const details = await Promise.all(
      products.map(async (product) => ({
        ...product,
        maker: makers.find((m) => m.id === product.maker_id),
        faq: await listApprovedFaq(db, product.id, lang),
      })),
    );
    // Schema projections keep the two consent scopes separate and strip extra fields.
    res.set("Cache-Control", "no-store").json(
      snapshotSchema.parse({
        index: products,
        products: products.map((p) => ({ ...p, short_description: shorten(p.description) })),
        details,
        makers,
      }),
    );
  });

  router.post("/orders/sync", async (req, res) => {
    const body = requestSchema.parse(req.body);
    const previous = await db
      .from("orders")
      .select("id")
      .eq("sync_key", body.idempotencyKey)
      .maybeSingle();
    assertNoError("orders", previous.error);
    if (previous.data) {
      res.json({ orderId: z.object({ id: z.uuid() }).parse(previous.data).id });
      return;
    }
    const products = await listApprovedProducts(db, body.language, {
      ids: body.items.map((i) => i.productId),
    });
    const priced = priceBasket(body.items, new Map(products.map((p) => [p.id, p])));
    if (priced.status === "out_of_stock")
      throw new HttpError(409, "out_of_stock", "Product unavailable");
    if (
      priced.status !== "ok" ||
      priced.baskets.length !== 1 ||
      priced.baskets[0]?.makerId !== body.makerId
    )
      throw new HttpError(400, "invalid_request", "Invalid maker basket");
    const basket = priced.baskets[0];
    const result = await db.rpc("sync_order", {
      p_key: body.idempotencyKey,
      p_local: body.localOrderNo,
      p_language: body.language,
      p_kiosk: body.kioskId,
      p_order: {
        maker_id: basket.makerId,
        total_aed: basket.totalAed,
        items: basket.lines.map(({ product, quantity }) => ({
          product_id: product.id,
          quantity,
          price_aed: product.price_aed,
        })),
      },
    });
    assertNoError("sync_order", result.error);
    const orderId = z.uuid().parse(result.data);
    queueAlert(notify, orderId, () => req.log?.warn("Order alert failed"));
    res.json({ orderId });
  });
  return router;
}
