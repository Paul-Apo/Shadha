import { z } from "zod";
import { HttpError } from "../http/errors.js";

export interface VoiceConfig {
  apiKey: string;
  realtimeModel: string;
  textModel: string;
  transcriptionModel: string;
  personaGender?: "neutral" | "female";
  voice: string;
  enabled: boolean;
  maxSeconds: number;
  fetch?: typeof fetch;
  /** Receives safe details of a failed OpenAI call: status, error code and field, never the message. */
  onUpstreamError?: (detail: UpstreamError) => void;
}

export interface UpstreamError {
  path: string;
  status?: number;
  code?: string;
  param?: string;
}

const upstreamErrorSchema = z.object({
  error: z.object({ code: z.string().nullish(), param: z.string().nullish() }),
});

async function describeFailure(path: string, response: Response): Promise<UpstreamError> {
  const parsed = upstreamErrorSchema.safeParse(await response.json().catch(() => null));
  return {
    path,
    status: response.status,
    ...(parsed.success && parsed.data.error.code && { code: parsed.data.error.code }),
    ...(parsed.success && parsed.data.error.param && { param: parsed.data.error.param }),
  };
}

export async function openAi<T>(
  config: VoiceConfig,
  path: string,
  body: unknown,
  schema: z.ZodType<T>,
  signal: AbortSignal,
): Promise<T> {
  let detail: UpstreamError = { path };
  try {
    const response = await (config.fetch ?? fetch)(`https://api.openai.com/v1/${path}`, {
      method: "POST",
      headers: { authorization: `Bearer ${config.apiKey}`, "content-type": "application/json" },
      body: JSON.stringify(body),
      signal,
    });
    if (response.ok) {
      const parsed = schema.safeParse(await response.json());
      if (parsed.success) return parsed.data;
      detail = { path, status: response.status, code: "unexpected_response_shape" };
    } else {
      detail = await describeFailure(path, response);
    }
  } catch (error) {
    // The upstream message may include request data; keep only its kind.
    detail = { path, code: error instanceof Error ? error.name : "network_error" };
  }
  config.onUpstreamError?.(detail);
  throw new HttpError(502, "voice_upstream", "The guide is temporarily unavailable.");
}
