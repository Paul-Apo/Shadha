import { eventSchema, type EventType } from "@shada/shared";
import type { z } from "zod";
import type { Db } from "../client.js";
import { assertNoError, parseRow, parseRows } from "../parse.js";

const TABLE = "events";

/** An anonymous event. It holds no IP address, user agent or other personal data. */
export const newEventSchema = eventSchema.pick({
  session_id: true,
  type: true,
  product_id: true,
  maker_id: true,
});
export type NewEvent = z.input<typeof newEventSchema>;

export async function recordEvent(db: Db, input: NewEvent): Promise<void> {
  const event = parseRow(TABLE, newEventSchema, input);
  const { error } = await db.from(TABLE).insert(event);
  assertNoError(TABLE, error);
}

/** Ids of the products a visit's events mention, for the given event types, oldest first. */
export async function listEventProductIds(
  db: Db,
  sessionId: string,
  types: readonly EventType[],
): Promise<string[]> {
  const { data, error } = await db
    .from(TABLE)
    .select("*")
    .eq("session_id", sessionId)
    .in("type", [...types])
    .not("product_id", "is", null)
    .order("at");
  assertNoError(TABLE, error);
  const ids = parseRows(TABLE, eventSchema, data).flatMap((e) =>
    e.product_id ? [e.product_id] : [],
  );
  return [...new Set(ids)];
}
