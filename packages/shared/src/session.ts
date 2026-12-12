import { z } from "zod";
import { aed, id, timestamp } from "./common.js";

export const LANGUAGES = ["en", "ar"] as const;
export const languageSchema = z.enum(LANGUAGES);
export type Language = z.infer<typeof languageSchema>;

/** A kiosk visit. Holds no personal data. */
export const sessionSchema = z.object({
  id,
  started_at: timestamp,
  ended_at: timestamp.nullable().default(null),
  last_active_at: timestamp,
  language: languageSchema,
  recap_token: z.string().regex(/^[0-9a-f]{32}$/, "Expected 16 random bytes as hex"),
  kiosk_id: z.string().min(1),
});
export type Session = z.infer<typeof sessionSchema>;

export const ORDER_STATUSES = ["pending", "ready", "fulfilled", "cancelled"] as const;
export const orderStatusSchema = z.enum(ORDER_STATUSES);
export type OrderStatus = z.infer<typeof orderStatusSchema>;

export const orderItemSchema = z.object({
  product_id: id,
  quantity: z.number().int().positive(),
  price_aed: aed,
});
export type OrderItem = z.infer<typeof orderItemSchema>;

/** An order handed to the maker's counter. Payment happens there, not in the app. */
export const orderSchema = z.object({
  id,
  session_id: id,
  maker_id: id,
  order_no: z.string().min(1),
  items: z.array(orderItemSchema).min(1),
  total_aed: aed,
  status: orderStatusSchema.default("pending"),
  created_at: timestamp,
});
export type Order = z.infer<typeof orderSchema>;

export const EVENT_TYPES = [
  "product_viewed",
  "product_added",
  "checkout",
  "recap_opened",
  "reorder_tap",
  "vcard_saved",
  "instagram_tap",
] as const;
export const eventTypeSchema = z.enum(EVENT_TYPES);
export type EventType = z.infer<typeof eventTypeSchema>;

/** Anonymous usage counts. */
export const eventSchema = z.object({
  id,
  session_id: id,
  type: eventTypeSchema,
  product_id: id.nullable().default(null),
  maker_id: id.nullable().default(null),
  at: timestamp,
});
export type Event = z.infer<typeof eventSchema>;
