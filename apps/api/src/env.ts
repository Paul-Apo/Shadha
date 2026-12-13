import { z } from "zod";

const required = z.string({ error: "is required" }).trim().min(1, "is required");

export const voiceSchema = z
  .string()
  .trim()
  .optional()
  .transform((voice) => voice || "ash");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  CORS_ORIGINS: required.transform((value) =>
    value
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
  ),
  SUPABASE_URL: z.url({ error: "must be a URL" }),
  SUPABASE_ANON_KEY: required,
  SUPABASE_SERVICE_ROLE_KEY: required,
  OPENAI_API_KEY: required,
  OPENAI_REALTIME_MODEL: required,
  OPENAI_TEXT_MODEL: required,
  CAMEL_PERSONA_GENDER: z.enum(["neutral", "female"]).default("neutral"),
  OPENAI_TTS_VOICE: voiceSchema,
  OPENAI_TRANSCRIPTION_MODEL: required,
  VOICE_ENABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((value) => value === "true"),
  OPENAI_SESSION_MAX_SECONDS: z.coerce.number().int().min(1).max(300).default(300),
  VAPID_PUBLIC_KEY: required.optional(),
  VAPID_PRIVATE_KEY: required.optional(),
  VAPID_SUBJECT: required.optional(),
  RESEND_API_KEY: required.optional(),
  RESEND_FROM: required.optional(),
  KIOSK_TOKEN: required.min(32, "must be at least 32 characters"),
  PUBLIC_RECAP_BASE_URL: z
    .url({ error: "must be a URL" })
    .transform((url) => url.replace(/\/+$/, "")),
  RECAP_TTL_DAYS: z.coerce.number().int().positive().default(90),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).default(1),
});

export type Env = z.infer<typeof envSchema>;

/**
 * Validates the environment and throws with every problem listed if anything
 * is missing or wrong. Empty values count as missing.
 */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const present = Object.fromEntries(
    Object.entries(source).filter(([, value]) => value !== undefined && value.trim() !== ""),
  );
  const result = envSchema.safeParse(present);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid environment variables:\n${problems}`);
  }
  return result.data;
}
