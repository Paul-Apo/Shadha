import { apiErrorSchema, realtimeResponseSchema, textChatResponseSchema } from "@shada/shared";
import { z } from "zod";

export class VoiceRequestError extends Error {
  constructor(readonly code: string) {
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
    throw new VoiceRequestError(error.success ? error.data.error.code : "unavailable");
  }
  return schema.parse(data);
}

export const voiceApi = {
  session: (body: unknown, signal: AbortSignal) =>
    post("realtime/session", body, realtimeResponseSchema, signal),
  text: (body: unknown, signal: AbortSignal) =>
    post("chat/text", body, textChatResponseSchema, signal),
  tool: (name: string, body: unknown, signal: AbortSignal) =>
    post(`tools/${name}`, body, z.json(), signal),
  usage: (body: unknown, signal: AbortSignal) =>
    post("realtime/usage", body, z.undefined(), signal),
};
