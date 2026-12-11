import { orderSchema, type Order, type OrderItem } from "@shada/shared";
import type { Db } from "../client.js";
import { assertNoError, parseRows } from "../parse.js";

const TABLE = "orders";

/** The orders placed during one visit, oldest first. */
export async function listOrdersForSession(db: Db, sessionId: string): Promise<Order[]> {
  const { data, error } = await db
    .from(TABLE)
    .select("*")
    .eq("session_id", sessionId)
    .order("created_at");
  assertNoError(TABLE, error);
  return parseRows(TABLE, orderSchema, data);
}

export interface NewOrder {
  maker_id: string;
  items: OrderItem[];
  total_aed: number;
}

export type CheckoutResult =
  { status: "ok"; orders: Order[] } | { status: "not_found" } | { status: "ended" };

/**
 * Places one order per maker for a visit and ends the visit, in one database
 * transaction. Order numbers are given out by the database (SH-001, per maker
 * per day). Refuses a visit that has ended or gone idle.
 */
export async function checkoutSession(
  db: Db,
  sessionId: string,
  orders: readonly NewOrder[],
  inactivityLimitMs: number,
): Promise<CheckoutResult> {
  const { data, error } = await db.rpc("checkout_session", {
    p_session_id: sessionId,
    p_orders: orders,
    p_inactivity_seconds: Math.floor(inactivityLimitMs / 1000),
  });
  if (error?.message === "session_not_found") return { status: "not_found" };
  if (error?.message === "session_ended") return { status: "ended" };
  assertNoError(TABLE, error);
  return { status: "ok", orders: parseRows(TABLE, orderSchema, data) };
}
