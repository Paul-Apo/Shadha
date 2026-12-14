import { apiErrorSchema, realtimeResponseSchema, textChatResponseSchema } from "@shada/shared";
import { z } from "zod";

export class VoiceRequestError extends Error {
  constructor(
    readonly code: string,
    readonly status?: number,
  ) {
    super(code);
  }
}

async function post<T>(
  path: string,
  body: unknown,
  schema: z.ZodType<T>,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch(`/api/k/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    ...(signal && { signal }),
  });
  const data: unknown =
    response.status === 204 ? undefined : await response.json().catch(() => null);
  if (!response.ok) {
    const error = apiErrorSchema.safeParse(data);
    throw new VoiceRequestError(
      error.success ? error.data.error.code : "unavailable",
      response.status,
    );
  }
  return schema.parse(data);
}

export const voiceApi = {
  language: (body: unknown, signal: AbortSignal) =>
    post(
      "realtime/language",
      body,
      z.object({
        instructions: z.string().min(1),
        transcription: z.object({ model: z.string(), prompt: z.string() }),
      }),
      signal,
    ),
  async session(body: unknown, signal: AbortSignal) {
    const connect = () => post("realtime/session", body, realtimeResponseSchema, signal);
    try {
      return await connect();
    } catch (error) {
      // Retry only transient setup failures, never microphone denial, limits or tool calls.
      const transient =
        error instanceof TypeError ||
        (error instanceof VoiceRequestError &&
          error.code !== "voice_disabled" &&
          [502, 503, 504].includes(error.status ?? 0));
      if (!transient || signal.aborted) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500));
      signal.throwIfAborted();
      return connect();
    }
  },
  text: (body: unknown, signal: AbortSignal) =>
    post("chat/text", body, textChatResponseSchema, signal),
  tool: (name: string, body: unknown, signal: AbortSignal) =>
    post(`tools/${name}`, body, z.json(), signal),
  usage: (body: unknown, signal: AbortSignal) =>
    post("realtime/usage", body, z.undefined(), signal),
};
