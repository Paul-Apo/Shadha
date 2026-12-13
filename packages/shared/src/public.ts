// What the API returns to the kiosk and the recap page: approved, localised
// fields only. Nothing here may carry unapproved text or unconsented contacts.
import { z } from "zod";
import { aed, id } from "./common.js";
import { contactChannelSchema } from "./maker.js";
import { photoCreditSchema, productCategorySchema, strengthSchema } from "./product.js";

const bilingual = z.object({ en: z.string(), ar: z.string() });

export const publicProductSchema = z.object({
  id,
  maker_id: id,
  name: z.string(),
  /** Both scripts, for showing the name in English and Arabic side by side. */
  names: bilingual,
  category: productCategorySchema,
  description: z.string(),
  how_to_use: z.string(),
  story: z.string(),
  scent_notes: z.array(z.string()),
  strength: strengthSchema.nullable(),
  occasions: z.array(z.string()),
  price_aed: aed,
  size_label: z.string(),
  featured: z.boolean().optional(),
  featured_note: z.string().max(140).nullish(),
  maker_name: z.string().optional(),
  maker_story: z.string().optional(),
  in_stock: z.boolean(),
  ...photoCreditSchema.shape,
  image_url: z.url().nullable(),
  is_sample: z.boolean(),
});
export type PublicProduct = z.infer<typeof publicProductSchema>;

export const publicFaqSchema = z.object({
  id,
  product_id: id,
  question: z.string(),
  answer: z.string(),
});
export type PublicFaq = z.infer<typeof publicFaqSchema>;

export const publicMakerSchema = z.object({
  id,
  slug: z.string(),
  display_name: z.string(),
  display_names: bilingual,
  bio: z.string(),
  story: z.string(),
  stall_label: z.string(),
  photo_url: z.url().nullable(),
  is_sample: z.boolean(),
});
export type PublicMaker = z.infer<typeof publicMakerSchema>;

export const publicContactSchema = z.object({
  channel: contactChannelSchema,
  value: z.string(),
  label: z.string(),
});
export type PublicContact = z.infer<typeof publicContactSchema>;
