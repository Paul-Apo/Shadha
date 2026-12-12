import { operatorOrders, orderDecision } from "@shada/shared";
import { Router } from "express";
import { z } from "zod";
import type { Db } from "../db/client.js";
import { assertNoError } from "../db/parse.js";
import { HttpError, notFound } from "../http/errors.js";

// Kiosk-token only. This path is intentionally absent from the visitor proxy.
export function operatorRouter(db: Db): Router {
  const router = Router();
  router.post("/operator/orders", async (req, res) => {
    const { kioskId, decision } = z
      .strictObject({
        kioskId: z.string().regex(/^[A-Za-z0-9_-]{1,64}$/),
        decision: orderDecision.optional(),
      })
      .parse(req.body);
    const day = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Dubai",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
    const visible = () =>
      db
        .from("orders")
        .select(
          "id,order_no,local_order_no,status,total_aed,items,created_at,makers(display_name_en),sessions!inner(kiosk_id)",
        )
        .eq("order_day", day)
        .eq("sessions.kiosk_id", kioskId);
    if (decision) {
      const current = await visible().eq("id", decision.id).maybeSingle();
      assertNoError("orders", current.error);
      if (!current.data) throw notFound();
      const updated = await db
        .from("orders")
        .update({ status: decision.status })
        .eq("id", decision.id)
        .in("status", ["pending", "ready"])
        .eq("order_day", day)
        .select("id")
        .maybeSingle();
      assertNoError("orders", updated.error);
      if (!updated.data) throw new HttpError(409, "order_closed", "The order was already closed");
    }
    const orders = await visible().order("created_at", { ascending: false });
    assertNoError("orders", orders.error);
    res.set("cache-control", "no-store").json(operatorOrders.parse(orders.data));
  });
  return router;
}
