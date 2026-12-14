import { makerOrders } from "@shada/shared";
import { Router } from "express";
import { z } from "zod";
import type { Db } from "../db/client.js";
import { HttpError } from "../http/errors.js";
import { visitDate } from "../recap/build-recap.js";
import { subscription, endpoint } from "../notifications/orders.js";
const stall = z.object({ makerId: z.uuid() });
export function studioOrders(publicKey?: string) {
  const router = Router();
  router.get("/orders/:makerId", async (req, res) => {
    const db = res.locals.userDb as Db;
    const { makerId } = stall.parse(req.params);
    const { data } = await db
      .from("orders")
      .select("id,order_no,local_order_no,status,total_aed,items,created_at")
      .eq("maker_id", makerId)
      .eq("order_day", visitDate(new Date().toISOString()))
      .order("created_at", { ascending: false })
      .throwOnError();
    const { data: trials } = await db
      .from("product_trials")
      .select("id,product_id,created_at")
      .eq("maker_id", makerId)
      .gte("created_at", new Date(Date.now() - 10 * 60_000).toISOString())
      .order("created_at", { ascending: false })
      .throwOnError();
    res.json({ orders: makerOrders.parse(data), trials, publicKey: publicKey ?? null });
  });
  router.patch("/orders/:makerId", async (req, res) => {
    const db = res.locals.userDb as Db;
    const { makerId } = stall.parse(req.params);
    const { id, status } = z
      .strictObject({ id: z.uuid(), status: z.enum(["ready", "fulfilled"]) })
      .parse(req.body);
    const { data, error } = await db
      .from("orders")
      .update({ status })
      .eq("maker_id", makerId)
      .eq("id", id)
      .eq("order_day", visitDate(new Date().toISOString()))
      .in("status", status === "ready" ? ["pending"] : ["pending", "ready"])
      .select("id")
      .maybeSingle();
    if (error || !data) throw new HttpError(409, "order_closed", "Order unavailable");
    res.json(z.object({ id: z.uuid() }).parse(data));
  });
  router.post("/alerts/:makerId", async (req, res) => {
    const db = res.locals.userDb as Db;
    const { makerId } = stall.parse(req.params);
    const userId = z.uuid().parse(res.locals.makerUser);
    if (!publicKey) throw new HttpError(503, "push_unavailable", "Alerts unavailable");
    const body = z.union([subscription, z.strictObject({ remove: endpoint })]).parse(req.body);
    const table = db.from("push_subscriptions");
    const { error } =
      "remove" in body
        ? await table
            .delete()
            .eq("maker_id", makerId)
            .eq("user_id", userId)
            .eq("endpoint", body.remove)
        : await table.upsert({
            maker_id: makerId,
            user_id: userId,
            endpoint: body.endpoint,
            ...body.keys,
          });
    if (error) throw new HttpError(400, "alerts_failed", "Could not update alerts");
    res.json({ ok: true });
  });
  return router;
}
