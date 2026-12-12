import { describe, expect, it, vi } from "vitest";
import type { VoiceConfig } from "../ai/openai.js";
import { checkVoiceHealth } from "./health.js";

const KEY = "sk-test-secret-value";

function config(overrides: Partial<Omit<VoiceConfig, "fetch">> = {}) {
  const fetch = vi.fn<NonNullable<VoiceConfig["fetch"]>>(async (url) =>
    String(url).endsWith("/realtime/client_secrets")
      ? Response.json({ value: "ek_test", expires_at: 1 })
      : Response.json({ id: "model" }),
  );
  return {
    apiKey: KEY,
    realtimeModel: "gpt-realtime-mini",
    textModel: "gpt-4o-mini",
    transcriptionModel: "gpt-4o-mini-transcribe",
    voice: "marin",
    enabled: true,
    maxSeconds: 300,
    ...overrides,
    fetch,
  } satisfies VoiceConfig;
}

describe("checkVoiceHealth", () => {
  it("passes when the key, models and session settings all work", async () => {
    const health = await checkVoiceHealth(config());
    expect(health.ok).toBe(true);
    expect(health.checks.every((check) => check.ok)).toBe(true);
  });

  it("never includes the API key", async () => {
    const health = await checkVoiceHealth(config({ enabled: false }));
    expect(JSON.stringify(health)).not.toContain(KEY);
  });

  it("names a model the key cannot use, with a fix", async () => {
    const voice = config();
    voice.fetch.mockImplementation(async (url) =>
      String(url).includes("/models/gpt-4o-mini-transcribe")
        ? Response.json({}, { status: 404 })
        : Response.json({ value: "ek_test", expires_at: 1 }),
    );
    const health = await checkVoiceHealth(voice);
    const failed = health.checks.filter((check) => !check.ok);
    expect(failed).toHaveLength(1);
    expect(failed[0]?.name).toContain("gpt-4o-mini-transcribe");
    expect(failed[0]?.fix).toBeTruthy();
  });

  it("flags a key that is not a secret key and voice switched off", async () => {
    const health = await checkVoiceHealth(config({ apiKey: "key_trackingid", enabled: false }));
    expect(health.ok).toBe(false);
    expect(health.checks.filter((check) => !check.ok).map((check) => check.name)).toEqual([
      "VOICE_ENABLED is true",
      "OPENAI_API_KEY looks like a secret key",
    ]);
  });

  it("fails when OpenAI refuses the session settings", async () => {
    const voice = config();
    voice.fetch.mockImplementation(async (url) =>
      String(url).endsWith("/realtime/client_secrets")
        ? Response.json({ error: { code: "invalid_function_parameters" } }, { status: 400 })
        : Response.json({ id: "model" }),
    );
    const health = await checkVoiceHealth(voice);
    expect(health.ok).toBe(false);
    expect(health.checks.at(-1)?.ok).toBe(false);
  });
});
