import { z } from "zod";
import { WELCOME_COUNT } from "./stall.js";
import { id } from "./common.js";
import { emotionSchema } from "./emotion.js";
import { productCategorySchema, strengthSchema } from "./product.js";
import { languageSchema } from "./session.js";

export const serverVoiceTools = {
  search_products: z.strictObject({
    query: z.string().trim().min(1).max(200).optional(),
    filters: z
      .strictObject({
        category: productCategorySchema.optional(),
        strength: strengthSchema.optional(),
        occasion: z.string().trim().min(1).max(60).optional(),
        under_price: z.number().finite().positive().optional(),
        max_price: z.number().finite().nonnegative().optional(),
      })
      .optional(),
  }),
  get_product: z.strictObject({ id }),
  get_maker: z.strictObject({ id }),
};

export const clientVoiceTools = {
  request_trial: z.strictObject({ id }),
  add_to_basket: z.strictObject({ id, qty: z.number().int().min(1).max(10) }),
  remove_from_basket: z.strictObject({ id }),
  // OpenAI function parameters must be one plain object, so the model sees a flat
  // shape and the stricter per-view rules run after it.
  show: z
    .strictObject({
      view: z.enum(["grid", "basket", "product", "maker", "picks"]),
      ids: z.array(id).min(1).max(3).optional(),
      narrate: z.boolean().optional(),
      id: id.optional(),
    })
    .pipe(
      z.union([
        z.strictObject({
          view: z.literal("picks"),
          ids: z.array(id).min(1).max(3),
          narrate: z.boolean().optional(),
        }),
        z.strictObject({ view: z.enum(["grid", "basket"]) }),
        z.strictObject({ view: z.enum(["product", "maker"]), id }),
      ]),
    ),
  greet: z.strictObject({}),
  hop: z.strictObject({}),
  bow: z.strictObject({}),
  express: z.strictObject({ emotion: emotionSchema }),
  checkout: z.strictObject({ collected: z.boolean().optional() }),
};

export const voiceModeSchema = z.enum(["push_to_talk", "quiet"]);
export type VoiceMode = z.infer<typeof voiceModeSchema>;
const visit = { sessionId: id, language: languageSchema };
const welcomeIndex = z
  .number()
  .int()
  .min(0)
  .max(WELCOME_COUNT - 1)
  .optional();
export const realtimeRequestSchema = z.strictObject({
  ...visit,
  welcomeIndex,
  mode: voiceModeSchema,
});
export const realtimeResponseSchema = z.object({
  value: z.string().min(1),
  expiresAt: z.number().int().positive(),
  maxSeconds: z.number().int().positive().max(300),
});
export const voiceToolRequestSchema = z.strictObject({
  ...visit,
  arguments: z.record(z.string(), z.unknown()),
});
export const voiceUsageSchema = z.strictObject({
  sessionId: id,
  inputTokens: z.number().int().nonnegative().max(1_000_000),
  outputTokens: z.number().int().nonnegative().max(1_000_000),
});
const text = z.string().trim().min(1).max(1200);
export const textChatRequestSchema = z.strictObject({
  ...visit,
  text,
  welcomeIndex,
  pairingDiscussed: z.boolean().optional(),
  history: z
    .array(z.strictObject({ heard: text, reply: text }))
    .max(3)
    .default([]),
});
export const voiceCallSchema = z.object({
  name: z.string().min(1),
  arguments: z.record(z.string(), z.unknown()),
});
export const textChatResponseSchema = z.object({
  reply: z.string().trim().min(1),
  clientToolCalls: z.array(voiceCallSchema),
});
export type TextChatRequest = z.infer<typeof textChatRequestSchema>;
export type VoiceCall = z.infer<typeof voiceCallSchema>;

// Keep the internal animation command out of the spoken vocabulary.
export const FACE_TOOL = "set_facial_emotion";
export function clientToolName(name: string) {
  return name === FACE_TOOL ? "express" : name;
}
