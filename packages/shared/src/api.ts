// Request and response shapes for the API's catalog endpoints.
import { z } from "zod";
import { aed, id } from "./common.js";
import { photoCreditSchema, productCategorySchema, strengthSchema } from "./product.js";
import {
  publicContactSchema,
  publicFaqSchema,
  publicMakerSchema,
  publicProductSchema,
} from "./public.js";
import { languageSchema } from "./session.js";

// ---------------------------------------------------------------------------
// Requests
// ---------------------------------------------------------------------------

export const langQuerySchema = z.object({
  lang: languageSchema.default("en"),
});
export type LangQuery = z.infer<typeof langQuerySchema>;

export const productSearchQuerySchema = langQuerySchema.extend({
  q: z.string().trim().min(1).max(100).optional(),
  category: productCategorySchema.optional(),
  strength: strengthSchema.optional(),
  occasion: z.string().trim().min(1).max(50).optional(),
  max_price: z.coerce.number().nonnegative().max(1_000_000).optional(),
});
export type ProductSearchQuery = z.infer<typeof productSearchQuerySchema>;

export const idParamsSchema = z.object({ id });

export const createSessionRequestSchema = z.object({
  kioskId: z
    .string()
    .trim()
    .regex(/^[A-Za-z0-9_-]{1,64}$/, "letters, digits, - and _ only (max 64)"),
  language: languageSchema,
});
export type CreateSessionRequest = z.infer<typeof createSessionRequestSchema>;

export const updateSessionRequestSchema = z.object({
  language: languageSchema,
});
export type UpdateSessionRequest = z.infer<typeof updateSessionRequestSchema>;

export const MAX_BASKET_LINES = 30;
export const MAX_ITEM_QUANTITY = 20;

/** The basket the kiosk sends at checkout. Prices come from the catalog, never from the kiosk. */
export const checkoutRequestSchema = z.object({
  items: z
    .array(
      z.object({
        productId: id,
        quantity: z.number().int().min(1).max(MAX_ITEM_QUANTITY),
      }),
    )
    .min(1, "the basket is empty")
    .max(MAX_BASKET_LINES),
});
export type CheckoutRequest = z.infer<typeof checkoutRequestSchema>;

export const handoffOrderSchema = z.object({
  orderNo: z.string(),
  maker: z.object({ id, displayName: z.string() }),
  items: z.array(
    z.object({
      productId: id,
      name: z.string(),
      quantity: z.number().int().positive(),
      priceAed: aed,
      lineTotalAed: aed,
    }),
  ),
  totalAed: aed,
});
export type HandoffOrder = z.infer<typeof handoffOrderSchema>;

export const trialRequestSchema = z.strictObject({ productId: id });

/** What the handoff slip shows: one order per maker, and the recap link for the QR code. */
export const checkoutResponseSchema = z.object({
  orders: z.array(handoffOrderSchema).min(1),
  totalAed: aed,
  recapUrl: z.url(),
});
export type CheckoutResponse = z.infer<typeof checkoutResponseSchema>;

/** Events the kiosk may record. Checkout, recap and reorder events are recorded by the API itself. */
export const KIOSK_EVENT_TYPES = ["product_viewed", "product_added"] as const;

export const recordEventRequestSchema = z.object({
  sessionId: id,
  type: z.enum(KIOSK_EVENT_TYPES),
  productId: id,
});
export type RecordEventRequest = z.infer<typeof recordEventRequestSchema>;

export const recapTokenSchema = z.string().regex(/^[0-9a-f]{32}$/);

export const recapParamsSchema = z.object({ token: recapTokenSchema });

export const reorderParamsSchema = z.object({ token: recapTokenSchema, makerId: id });

/** The recap uses the visit's language unless ?lang is given. */
export const recapQuerySchema = z.object({ lang: languageSchema.optional() });

// ---------------------------------------------------------------------------
// Responses
// ---------------------------------------------------------------------------

/** One line per product, small enough to put the whole catalog in the AI's instructions. */
export const catalogIndexItemSchema = publicProductSchema.pick({
  id: true,
  name: true,
  category: true,
  strength: true,
  occasions: true,
  price_aed: true,
  maker_id: true,
  featured: true,
  featured_note: true,
  maker_name: true,
});
export const catalogIndexQuerySchema = langQuerySchema.extend({
  summary: z.enum(["true", "false"]).optional(),
});
export const catalogWithSummarySchema = z.object({
  items: z.array(catalogIndexItemSchema),
  summary: z.object({
    makers: z.array(z.string()),
    categories: z.partialRecord(productCategorySchema, z.number().int().positive()),
    priceRange: z.object({ min: aed, max: aed }).nullable(),
    featured: z.array(catalogIndexItemSchema.pick({ id: true, name: true, featured_note: true })),
  }),
});
export type CatalogIndexItem = z.infer<typeof catalogIndexItemSchema>;

/** One product in a list: enough for the kiosk's grid, filters and recommendation lines. */
export const productSummarySchema = z.object({
  id,
  name: z.string(),
  short_description: z.string(),
  description: z.string().optional(),
  size_label: z.string().optional(),
  how_to_use: z.string().optional(),
  maker_story: z.string().optional(),
  story: z.string().optional(),
  category: productCategorySchema,
  strength: strengthSchema.nullable(),
  occasions: z.array(z.string()),
  price_aed: aed,
  featured: z.boolean().optional(),
  featured_note: z.string().max(140).nullish(),
  maker_name: z.string().optional(),
  in_stock: z.boolean(),
  ...photoCreditSchema.shape,
  image_url: z.url().nullable(),
  maker_id: id,
  is_sample: z.boolean(),
});
export type ProductSummary = z.infer<typeof productSummarySchema>;

export const makerSummarySchema = publicMakerSchema.pick({
  id: true,
  display_name: true,
  stall_label: true,
  is_sample: true,
});
export type MakerSummary = z.infer<typeof makerSummarySchema>;

export const productDetailSchema = publicProductSchema.extend({
  faq: z.array(publicFaqSchema),
  maker: makerSummarySchema,
});
export type ProductDetail = z.infer<typeof productDetailSchema>;

export const makerProfileSchema = publicMakerSchema.extend({
  contacts: z.array(publicContactSchema),
});
export type MakerProfile = z.infer<typeof makerProfileSchema>;

export const sessionResponseSchema = z.object({
  sessionId: id,
  language: languageSchema,
});
export type SessionResponse = z.infer<typeof sessionResponseSchema>;

export const recapProductSchema = z.object({
  id,
  makerId: id,
  name: z.string(),
  names: z.object({ en: z.string(), ar: z.string() }),
  category: productCategorySchema,
  priceAed: aed,
  ...photoCreditSchema.shape,
  imageUrl: z.url().nullable(),
  howToUse: z.string(),
  story: z.string(),
  isSample: z.boolean(),
  viewed: z.boolean(),
  orderedQuantity: z.number().int().nonnegative(),
});
export type RecapProduct = z.infer<typeof recapProductSchema>;

export const reorderLinkSchema = z.object({
  channel: z.literal("whatsapp"),
  /** Path on the API that counts the tap and redirects to WhatsApp. */
  path: z.string().startsWith("/r/"),
});
export type ReorderLink = z.infer<typeof reorderLinkSchema>;

export const recapMakerSchema = z.object({
  photoUrl: z.url().nullable().optional(),
  bio: z.string().optional(),
  categories: z.array(productCategorySchema).optional(),
  id,
  displayName: z.string(),
  story: z.string(),
  isSample: z.boolean(),
  contacts: z.array(publicContactSchema),
  reorderLinks: z.array(reorderLinkSchema),
});
export type RecapMaker = z.infer<typeof recapMakerSchema>;

/** The visitor's recap. Holds nothing that identifies the visit or the visitor. */
export const recapResponseSchema = z
  .object({
    visitDate: z.iso.date(),
    language: languageSchema,
    products: z.array(recapProductSchema),
    makers: z.array(recapMakerSchema),
  })
  .strict();
export type RecapResponse = z.infer<typeof recapResponseSchema>;

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    request_id: z.string(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Shortens text to at most `max` characters, at a word boundary where possible. */
export function shorten(text: string, max = 140): string {
  const clean = text.trim().replace(/\s+/g, " ");
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  return `${(lastSpace > max / 2 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
}
