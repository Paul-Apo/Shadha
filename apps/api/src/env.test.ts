import { describe, expect, it } from "vitest";
import { parseEnv } from "./env.js";

const valid = {
  CORS_ORIGINS: "http://localhost:3000, https://kiosk.example",
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_ANON_KEY: "test-anon-key",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
  OPENAI_API_KEY: "test-openai-key",
  OPENAI_REALTIME_MODEL: "test-realtime-model",
  OPENAI_TEXT_MODEL: "test-text-model",
  OPENAI_TTS_VOICE: "test-voice",
  OPENAI_TRANSCRIPTION_MODEL: "test-transcription-model",
  KIOSK_TOKEN: "k".repeat(32),
  PUBLIC_RECAP_BASE_URL: "http://localhost:3000/r/",
};

describe("parseEnv", () => {
  it("parses a valid environment and applies defaults", () => {
    const env = parseEnv(valid);
    expect(env.OPENAI_TTS_VOICE).toBe("test-voice");
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe("development");
    expect(env.CORS_ORIGINS).toEqual(["http://localhost:3000", "https://kiosk.example"]);
    expect(env.RECAP_TTL_DAYS).toBe(90);
    expect(env.PUBLIC_RECAP_BASE_URL).toBe("http://localhost:3000/r");
  });

  it.each([undefined, "", "  "])("defaults the voice to Ash for %j", (voice) => {
    expect(parseEnv({ ...valid, OPENAI_TTS_VOICE: voice }).OPENAI_TTS_VOICE).toBe("ash");
  });

  it("rejects a short kiosk token", () => {
    expect(() => parseEnv({ ...valid, KIOSK_TOKEN: "too-short" })).toThrow(/KIOSK_TOKEN/);
  });

  it("rejects a recap lifetime that isn't a positive whole number", () => {
    expect(() => parseEnv({ ...valid, RECAP_TTL_DAYS: "0" })).toThrow(/RECAP_TTL_DAYS/);
  });

  it("fails when a variable is missing", () => {
    const { OPENAI_API_KEY: _omitted, ...rest } = valid;
    expect(() => parseEnv(rest)).toThrow(/OPENAI_API_KEY/);
  });

  it("treats empty values as missing", () => {
    expect(() => parseEnv({ ...valid, SUPABASE_SERVICE_ROLE_KEY: "  " })).toThrow(
      /SUPABASE_SERVICE_ROLE_KEY/,
    );
  });

  it("lists every problem at once", () => {
    expect(() => parseEnv({})).toThrow(/CORS_ORIGINS[\s\S]*OPENAI_TEXT_MODEL/);
  });

  it("rejects a bad port", () => {
    expect(() => parseEnv({ ...valid, PORT: "not-a-port" })).toThrow(/PORT/);
  });
});
