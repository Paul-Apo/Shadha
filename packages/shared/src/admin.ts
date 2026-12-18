import { orderSchema } from "./session.js";
import { z } from "zod";
import { makerSchema, makerContactSchema, contactChannelSchema } from "./maker.js";
import { productSchema, productFaqSchema, strengthSchema } from "./product.js";

export const adminCatalogSchema = z.object({
  makers: z.array(makerSchema),
  products: z.array(productSchema),
  contacts: z.array(makerContactSchema),
  faq: z.array(productFaqSchema),
});
export type AdminCatalog = z.infer<typeof adminCatalogSchema>;
const required = z.string().trim().min(1).max(300);
const text = z.string().max(5000);
const fields = z.array(z.string().trim().min(1).max(120)).max(40);
export const profileEdit = z.strictObject({
  display_name_en: required,
  display_name_ar: required,
  bio_en: text,
  bio_ar: text,
  story_en: text,
  story_ar: text,
  stall_label: text,
  recap_photo: z.boolean().optional(),
  photo_url: z.url().nullable(),
});
export const productEdit = z.strictObject({
  name_en: required,
  name_ar: required,
  description_en: text,
  description_ar: text,
  how_to_use_en: text,
  how_to_use_ar: text,
  story_en: text,
  story_ar: text,
  price_aed: z.number().min(0).max(99999999.99).multipleOf(0.01),
  featured: z.boolean(),
  featured_note_en: z.string().trim().max(140).nullable(),
  featured_note_ar: z.string().trim().max(140).nullable(),
  size_label: text,
  category: productSchema.shape.category,
  strength: strengthSchema.nullable(),
  occasions: fields,
  scent_notes: fields,
  in_stock: z.boolean(),
  image_url: z.url().nullable(),
});
export const faqEdit = z.strictObject({
  question_en: required,
  question_ar: required,
  answer_en: text.trim().min(1),
  answer_ar: text.trim().min(1),
});
export const contactEdit = z.strictObject({
  label: text,
  value: required,
  show_on_screen: z.boolean(),
  show_on_recap: z.boolean(),
  consented: z.boolean(),
});
export const newContact = contactEdit
  .pick({ value: true, label: true })
  .extend({ maker_id: z.uuid(), channel: contactChannelSchema });
export const newFaq = faqEdit.extend({ product_id: z.uuid() });
/**
 * A maker's new product. It starts as a hidden draft: it can't be created approved or featured.
 * Names, category, price, the English description and the English story are required, so the
 * camel always has something true to say; the rest is optional.
 */
export const newProduct = productEdit
  .omit({ featured: true, featured_note_en: true, featured_note_ar: true })
  .extend({
    maker_id: z.uuid(),
    description_en: text.trim().min(1),
    story_en: text.trim().min(1),
  })
  .partial({
    description_ar: true,
    how_to_use_en: true,
    how_to_use_ar: true,
    story_ar: true,
    size_label: true,
    strength: true,
    occasions: true,
    scent_notes: true,
    in_stock: true,
    image_url: true,
  });
export const approvalEdit = z.strictObject({ approved: z.boolean() });
export const uploadResponse = z.strictObject({ url: z.url() });
export const imageLimit = 2 * 1024 * 1024;
export const imageTypes = ["image/jpeg", "image/png", "image/webp"] as const;

export const makerOrders = z.array(
  orderSchema
    .pick({
      id: true,
      order_no: true,
      status: true,
      total_aed: true,
      items: true,
      created_at: true,
    })
    .extend({ local_order_no: z.string().nullable() }),
);
export const makerOrderFeed = z.object({
  orders: makerOrders,
  trials: z
    .array(z.object({ id: z.uuid(), product_id: z.uuid(), created_at: z.string() }))
    .default([]),
  publicKey: z.string().nullable(),
});
