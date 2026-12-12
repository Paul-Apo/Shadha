import { z } from "zod";
import {
  checkoutRequestSchema,
  makerProfileSchema,
  productDetailSchema,
  productSummarySchema,
  catalogIndexItemSchema,
} from "./api.js";
import { languageSchema } from "./session.js";
import { publicContactSchema } from "./public.js";

export const syncOrderSchema = checkoutRequestSchema
  .extend({
    idempotencyKey: z.uuid(),
    localOrderNo: z.string().regex(/^L-\d{3,12}$/),
    makerId: z.uuid(),
    language: languageSchema,
  })
  .strict();
export const snapshotSchema = z.object({
  index: z.array(catalogIndexItemSchema),
  products: z.array(productSummarySchema),
  details: z.array(productDetailSchema),
  makers: z.array(makerProfileSchema.extend({ recapContacts: z.array(publicContactSchema) })),
});
export type Snapshot = z.infer<typeof snapshotSchema>;
