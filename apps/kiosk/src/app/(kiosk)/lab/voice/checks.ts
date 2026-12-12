import {
  realtimeResponseSchema,
  sessionResponseSchema,
  textChatResponseSchema,
} from "@shada/shared";
import { z } from "zod";

export type CheckStatus = "pending" | "running" | "pass" | "fail";

export interface Check {
  id: string;
  label: string;
  status: CheckStatus;
  detail?: string;
  fix?: string;
}

export const healthSchema = z.object({
  ok: z.boolean(),
  models: z.object({
    realtime: z.string(),
    text: z.string(),
    transcription: z.string(),
    voice: z.string(),
  }),
  checks: z.array(z.object({ name: z.string(), ok: z.boolean(), fix: z.string().optional() })),
});

export const STEPS = [
  { id: "secure", label: "Page is secure, so the browser allows the microphone" },
  { id: "proxy", label: "Kiosk reaches the API through /api/k (pairing cookie passes)" },
  { id: "env", label: "API env: key, models, VOICE_ENABLED" },
  { id: "text", label: "Text chat answers from the catalog" },
  { id: "mic", label: "Microphone permission" },
  { id: "mint", label: "API mints a voice session" },
  { id: "webrtc", label: "Browser connects to OpenAI Realtime" },
  { id: "audio", label: "Camel's voice plays" },
  { id: "events", label: "Realtime events arrive" },
] as const;

export type StepId = (typeof STEPS)[number]["id"];

/** Plain fixes for the proxy's answers, so nobody has to read status codes. */
export function proxyFix(status: number): string {
  if (status === 401 || status === 403)
    return "This screen is not paired. Open /pair and enter the PIN.";
  if (status === 404) return "The kiosk does not forward this route. Update the kiosk app.";
  if (status >= 500) return "The API is not running or not reachable. Start it and check API_URL.";
  return `Unexpected answer ${status} from the kiosk proxy.`;
}

async function call<T>(
  method: "GET" | "POST",
  path: string,
  schema: z.ZodType<T>,
  body?: unknown,
): Promise<{ ok: true; data: T } | { ok: false; status: number; code?: string }> {
  const response = await fetch(`/api/k/${path}`, {
    method,
    cache: "no-store",
    ...(body !== undefined && {
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    }),
  });
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const code = z.object({ error: z.object({ code: z.string() }) }).safeParse(data);
    return {
      ok: false,
      status: response.status,
      ...(code.success && { code: code.data.error.code }),
    };
  }
  const parsed = schema.safeParse(data);
  return parsed.success ? { ok: true, data: parsed.data } : { ok: false, status: 200 };
}

export const labApi = {
  health: () => call("GET", "realtime/health", healthSchema),
  startSession: () => call("POST", "sessions", sessionResponseSchema, { language: "en" }),
  endSession: (id: string) => call("POST", `sessions/${id}/end`, z.unknown()),
  text: (sessionId: string) =>
    call("POST", "chat/text", textChatResponseSchema, {
      sessionId,
      language: "en",
      text: "what bakhoor do you have?",
    }),
  mint: (sessionId: string) =>
    call("POST", "realtime/session", realtimeResponseSchema, {
      sessionId,
      language: "en",
      mode: "push_to_talk",
    }),
};
