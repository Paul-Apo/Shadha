import { z } from "zod";
import { openAi, type VoiceConfig } from "../ai/openai.js";
import { voiceTools } from "../ai/tools.js";

export interface HealthCheck {
  name: string;
  ok: boolean;
  /** What to do about a failure, in plain words. Never contains secrets. */
  fix?: string;
}

export interface VoiceHealth {
  ok: boolean;
  enabled: boolean;
  models: { realtime: string; text: string; transcription: string; voice: string };
  checks: HealthCheck[];
}

const KEY_FIX = "Set OPENAI_API_KEY to a project secret key (starts with sk-) and restart the API.";

async function modelCheck(config: VoiceConfig, label: string, model: string): Promise<HealthCheck> {
  const name = `${label} model "${model}" is available`;
  try {
    const response = await (config.fetch ?? fetch)(
      `https://api.openai.com/v1/models/${encodeURIComponent(model)}`,
      {
        headers: { authorization: `Bearer ${config.apiKey}` },
        signal: AbortSignal.timeout(5000),
      },
    );
    if (response.ok) return { name, ok: true };
    if (response.status === 401) return { name, ok: false, fix: KEY_FIX };
    return {
      name,
      ok: false,
      fix: `OpenAI does not offer "${model}" to this key. Pick a model from the OpenAI dashboard and set it in the API's env.`,
    };
  } catch {
    return { name, ok: false, fix: "The API could not reach OpenAI. Check the server's internet." };
  }
}

/** Mints a throwaway session with the real tools and settings; OpenAI validates them here. */
async function sessionCheck(config: VoiceConfig): Promise<HealthCheck> {
  const name = "OpenAI accepts the voice session settings and tools";
  try {
    await openAi(
      config,
      "realtime/client_secrets",
      {
        expires_after: { anchor: "created_at", seconds: 10 },
        session: {
          type: "realtime",
          model: config.realtimeModel,
          tools: voiceTools,
          audio: {
            input: { transcription: { model: config.transcriptionModel } },
            output: { voice: config.voice },
          },
        },
      },
      z.object({ value: z.string().min(1) }),
      AbortSignal.timeout(7000),
    );
    return { name, ok: true };
  } catch {
    return {
      name,
      ok: false,
      fix: 'OpenAI refused the session. The API log line "OpenAI request failed" names the field it rejected.',
    };
  }
}

export async function checkVoiceHealth(config: VoiceConfig | undefined): Promise<VoiceHealth> {
  if (!config) {
    return {
      ok: false,
      enabled: false,
      models: { realtime: "", text: "", transcription: "", voice: "" },
      checks: [{ name: "Voice is configured", ok: false, fix: KEY_FIX }],
    };
  }
  const models = {
    realtime: config.realtimeModel,
    text: config.textModel,
    transcription: config.transcriptionModel,
    voice: config.voice,
  };
  const checks: HealthCheck[] = [
    {
      name: "VOICE_ENABLED is true",
      ok: config.enabled,
      ...(!config.enabled && { fix: "Set VOICE_ENABLED=true in the API's env and restart it." }),
    },
    {
      name: "OPENAI_API_KEY looks like a secret key",
      ok: config.apiKey.startsWith("sk-"),
      ...(!config.apiKey.startsWith("sk-") && { fix: KEY_FIX }),
    },
    ...(await Promise.all([
      modelCheck(config, "Realtime", config.realtimeModel),
      modelCheck(config, "Text", config.textModel),
      modelCheck(config, "Transcription", config.transcriptionModel),
    ])),
    await sessionCheck(config),
  ];
  return { ok: checks.every((check) => check.ok), enabled: config.enabled, models, checks };
}
