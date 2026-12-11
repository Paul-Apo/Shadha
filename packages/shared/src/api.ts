// Request and response shapes for the API's catalog endpoints.
import { z } from "zod";
import { aed, id } from "./common.js";
import { productCategorySchema, strengthSchema } from "./product.js";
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
});
export type CatalogIndexItem = z.infer<typeof catalogIndexItemSchema>;

export const productSummarySchema = z.object({
  id,
  name: z.string(),
  short_description: z.string(),
  price_aed: aed,
  image_url: z.url().nullable(),
  maker_id: id,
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
