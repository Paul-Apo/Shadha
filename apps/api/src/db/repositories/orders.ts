import { orderSchema, type Order } from "@shada/shared";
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
