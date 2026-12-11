import { eventSchema } from "@shada/shared";
import type { z } from "zod";
import type { Db } from "../client.js";
import { assertNoError, parseRow } from "../parse.js";

const TABLE = "events";

/** An anonymous event. It holds no IP address, device id or other personal data. */
export const newEventSchema = eventSchema.pick({ session_id: true, type: true, product_id: true });
export type NewEvent = z.input<typeof newEventSchema>;

export async function recordEvent(db: Db, input: NewEvent): Promise<void> {
  const event = parseRow(TABLE, newEventSchema, input);
  const { error } = await db.from(TABLE).insert(event);
  assertNoError(TABLE, error);
}
