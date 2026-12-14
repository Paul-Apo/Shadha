import "server-only";
import { createHmac } from "node:crypto";
import { z } from "zod";

/** Server-only settings. None of these may ever reach the browser. */
const serverEnvSchema = z.object({
  /** Base URL of the Express API, e.g. http://localhost:4000 */
  API_URL: z.url(),
  /**
   * The API's address as visitors' phones see it, for links on the public recap
   * page (Order again). Defaults to API_URL, which only works when they match.
   */
  PUBLIC_API_URL: z.url().optional(),
  /** Shared secret the API expects in `x-kiosk-token`. */
  KIOSK_TOKEN: z.string().min(32, "must be at least 32 characters"),
  /** Setting the web client ID enables operator-only Google sign-in. */
  GOOGLE_CLIENT_ID: z.string().trim().min(1).optional(),
  KIOSK_OPERATOR_EMAILS: z.string().trim().min(1).optional(),
  /** Protect the on-device maintenance panel separately from screen access. */
  KIOSK_PIN: z.string().regex(/^\d{6,12}$/, "must be 6 to 12 digits"),
  /** Secret that signs the pairing cookie. */
  KIOSK_COOKIE_SECRET: z.string().min(32, "must be at least 32 characters"),
  /** Sent to the API when a visit starts, so visits can be told apart per screen. */
  KIOSK_ID: z
    .string()
    .regex(/^[A-Za-z0-9_-]{1,64}$/, "letters, digits, - and _ only (max 64)")
    .default("kiosk-1"),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse(source);
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  ${issue.path.join(".")}: ${issue.message}`)
      .join("\n");
    throw new Error(`Invalid kiosk server environment:\n${problems}`);
  }
  const env = result.data;
  if (env.GOOGLE_CLIENT_ID || env.KIOSK_OPERATOR_EMAILS) {
    if (!env.GOOGLE_CLIENT_ID) throw new Error("Missing GOOGLE_CLIENT_ID");
    // A switch to Google or a change to the operator list retires old pairings.
    env.KIOSK_COOKIE_SECRET = createHmac("sha256", env.KIOSK_COOKIE_SECRET)
      .update(JSON.stringify([env.GOOGLE_CLIENT_ID, env.KIOSK_OPERATOR_EMAILS]))
      .digest("hex");
  }
  return env;
}

let cached: ServerEnv | undefined;

/** Reads and validates the server environment once; throws listing every problem. */
export function serverEnv(): ServerEnv {
  cached ??= parseServerEnv(process.env);
  return cached;
}

/** For tests only. */
export function resetServerEnvCache(): void {
  cached = undefined;
}

/** Base URL for API links that visitors open on their own phones. */
export function publicApiUrl(env: ServerEnv = serverEnv()): string {
  return (env.PUBLIC_API_URL ?? env.API_URL).replace(/\/+$/, "");
}
