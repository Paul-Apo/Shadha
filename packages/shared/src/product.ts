import { z } from "zod";
import { aed, id, timestamp } from "./common.js";

export const PRODUCT_CATEGORIES = [
  "perfume_oil",
  "attar",
  "oud",
  "bakhoor",
  "dukhoon",
  "mukhammariyya",
  "craft",
  "food",
  "accessory",
] as const;
export const productCategorySchema = z.enum(PRODUCT_CATEGORIES);
export type ProductCategory = z.infer<typeof productCategorySchema>;

export const STRENGTHS = ["soft", "medium", "strong"] as const;
export const strengthSchema = z.enum(STRENGTHS);
export type Strength = z.infer<typeof strengthSchema>;

export const productSchema = z.object({
  id,
  maker_id: id,
  name_en: z.string().min(1),
  name_ar: z.string().min(1),
  category: productCategorySchema,
  description_en: z.string(),
  description_ar: z.string(),
  how_to_use_en: z.string(),
  how_to_use_ar: z.string(),
  scent_notes: z.array(z.string()).default([]),
  strength: strengthSchema.nullable().default(null),
  occasions: z.array(z.string()).default([]),
  price_aed: aed,
  featured: z.boolean().optional(),
  featured_note_en: z.string().max(140).nullish(),
  featured_note_ar: z.string().max(140).nullish(),
  size_label: z.string(),
  in_stock: z.boolean().default(true),
  image_url: z.url().nullable().default(null),
  story_en: z.string(),
  story_ar: z.string(),
  approved_at: timestamp.nullable().default(null),
  is_sample: z.boolean().default(false),
});
export type Product = z.infer<typeof productSchema>;

export const productFaqSchema = z.object({
  id,
  product_id: id,
  question_en: z.string().min(1),
  question_ar: z.string().min(1),
  answer_en: z.string().min(1),
  answer_ar: z.string().min(1),
  approved_at: timestamp.nullable().default(null),
});
export type ProductFaq = z.infer<typeof productFaqSchema>;
