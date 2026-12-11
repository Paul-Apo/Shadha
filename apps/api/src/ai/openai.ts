import type { z } from "zod";
import { HttpError } from "../http/errors.js";

export interface VoiceConfig {
  apiKey: string;
  realtimeModel: string;
  textModel: string;
  transcriptionModel: string;
  voice: string;
  enabled: boolean;
  maxSeconds: number;
  fetch?: typeof fetch;
}

export async function openAi<T>(
  config: VoiceConfig,
  path: string,
  body: unknown,
  schema: z.ZodType<T>,
  signal: AbortSignal,
): Promise<T> {
  try {
    const response = await (config.fetch ?? fetch)(`https://api.openai.com/v1/${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${config.apiKey}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    if (response.ok) return schema.parse(await response.json());
  } catch {
    // The upstream error may include request data; keep it out of API responses and logs.
  }
  throw new HttpError(502, "voice_upstream", "The guide is temporarily unavailable.");
}
