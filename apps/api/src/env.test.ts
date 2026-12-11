import { describe, expect, it } from "vitest";
import { parseEnv } from "./env.js";

const valid = {
  CORS_ORIGINS: "http://localhost:3000, https://kiosk.example",
  SUPABASE_URL: "http://127.0.0.1:54321",
  SUPABASE_SERVICE_ROLE_KEY: "test-service-role-key",
  OPENAI_API_KEY: "test-openai-key",
  OPENAI_REALTIME_MODEL: "test-realtime-model",
  OPENAI_TEXT_MODEL: "test-text-model",
};

describe("parseEnv", () => {
  it("parses a valid environment and applies defaults", () => {
    const env = parseEnv(valid);
    expect(env.PORT).toBe(4000);
    expect(env.NODE_ENV).toBe("development");
    expect(env.CORS_ORIGINS).toEqual(["http://localhost:3000", "https://kiosk.example"]);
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
