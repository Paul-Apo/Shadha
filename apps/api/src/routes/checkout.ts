import { queueAlert, type NotifyOrder } from "../notifications/orders.js";
import {
  checkoutRequestSchema,
  idParamsSchema,
  type CheckoutResponse,
  type HandoffOrder,
} from "@shada/shared";
import { Router } from "express";
import { priceBasket } from "../checkout/price-basket.js";
import { SESSION_INACTIVITY_LIMIT_MS } from "../config.js";
import type { Db } from "../db/client.js";
import {
  checkoutSession,
  getMaker,
  getSession,
  listApprovedProducts,
  recordEvent,
} from "../db/repositories/index.js";
import { HttpError, notFound, sessionEnded } from "../http/errors.js";

/**
 * Checkout hands the basket to the makers' counters: one order per maker,
 * each with its own order number. Payment happens at the counter.
 */
export function checkoutRouter(db: Db, recapBaseUrl: string, notify?: NotifyOrder): Router {
  const router = Router();

  router.post("/sessions/:id/checkout", async (req, res) => {
    const params = idParamsSchema.safeParse({ id: req.params.id });
    if (!params.success) throw notFound("Session not found");
    const body = checkoutRequestSchema.parse(req.body);

    const session = await getSession(db, params.data.id);
    if (!session) throw notFound("Session not found");
    const lang = session.language;

    const ids = [...new Set(body.items.map((item) => item.productId))];
    const catalog = new Map(
      (await listApprovedProducts(db, lang, { ids })).map((product) => [product.id, product]),
    );
    const priced = priceBasket(body.items, catalog);
    if (priced.status === "unknown_product") {
      throw new HttpError(400, "invalid_request", `items: unknown product ${priced.productId}`);
    }
    if (priced.status === "out_of_stock") {
      throw new HttpError(409, "out_of_stock", `Product ${priced.productId} is out of stock`);
    }

    const result = await checkoutSession(
      db,
      session.id,
      priced.baskets.map((basket) => ({
        maker_id: basket.makerId,
        items: basket.lines.map((line) => ({
          product_id: line.product.id,
          quantity: line.quantity,
          price_aed: line.product.price_aed,
        })),
        total_aed: basket.totalAed,
      })),
      SESSION_INACTIVITY_LIMIT_MS,
    );
    if (result.status === "not_found") throw notFound("Session not found");
    if (result.status === "ended") throw sessionEnded();

    for (const order of result.orders)
      queueAlert(notify, order.id, () => req.log?.warn("Order alert failed"));
    // The visit is now ended, so the API counts the checkout itself.
    await recordEvent(db, {
      session_id: session.id,
      type: "checkout",
      product_id: null,
      maker_id: null,
    }).catch((error: unknown) => req.log?.warn({ err: error }, "could not record event"));

    const orders: HandoffOrder[] = await Promise.all(
      priced.baskets.map(async (basket) => {
        const order = result.orders.find((o) => o.maker_id === basket.makerId);
        const maker = await getMaker(db, basket.makerId, lang);
        if (!order || !maker) throw new Error("Checkout returned an incomplete order");
        return {
          orderNo: order.order_no,
          maker: { id: maker.id, displayName: maker.display_name },
          items: basket.lines.map((line) => ({
            productId: line.product.id,
            name: line.product.name,
            quantity: line.quantity,
            priceAed: line.product.price_aed,
            lineTotalAed: line.lineTotalAed,
          })),
          totalAed: basket.totalAed,
        };
      }),
    );

    const response: CheckoutResponse = {
      orders,
      totalAed: priced.totalAed,
      recapUrl: `${recapBaseUrl}/${session.recap_token}`,
    };
    res.status(201).json(response);
  });

  return router;
}
