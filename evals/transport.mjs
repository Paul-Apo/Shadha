import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { createApp } from "../apps/api/dist/app.js";
import { parseEnv } from "../apps/api/dist/env.js";
import { createDb } from "../apps/api/dist/db/client.js";
import { requestInMemory } from "../apps/api/scripts/eval-http.mjs";

const apiRequire = createRequire(new URL("../apps/api/package.json", import.meta.url));
export const { z } = apiRequire("zod");

function mock() {
  const { createClient } = apiRequire("@supabase/supabase-js");
  const now = new Date().toISOString();
  const session = {
    id: crypto.randomUUID(),
    kiosk_id: "eval",
    language: "en",
    started_at: now,
    last_active_at: now,
    ended_at: null,
    recap_token: "0".repeat(32),
  };
  const db = createClient("http://db.invalid", "mock", {
    global: {
      fetch: async (url, init) =>
        Response.json(
          new URL(String(url)).pathname.endsWith("/sessions")
            ? init.method === "POST"
              ? session
              : [session]
            : [],
        ),
    },
  });
  return {
    db,
    kioskToken: crypto.randomUUID(),
    voice: {
      textModel: "mock",
      fetch: async () =>
        Response.json({
          output: [{ type: "message", content: [{ type: "output_text", text: "Mock answer" }] }],
        }),
    },
  };
}

function live() {
  process.loadEnvFile(fileURLToPath(new URL("../apps/api/.env", import.meta.url)));
  const env = parseEnv(process.env);
  if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(env.SUPABASE_URL).hostname))
    throw new Error("Use a local SAMPLE database");
  return {
    db: createDb(env),
    kioskToken: env.KIOSK_TOKEN,
    voice: {
      apiKey: env.OPENAI_API_KEY,
      textModel: env.OPENAI_TEXT_MODEL,
      enabled: env.VOICE_ENABLED,
      realtimeModel: env.OPENAI_REALTIME_MODEL,
      transcriptionModel: env.OPENAI_TRANSCRIPTION_MODEL,
      voice: env.OPENAI_TTS_VOICE,
      personaGender: env.CAMEL_PERSONA_GENDER,
      maxSeconds: env.OPENAI_SESSION_MAX_SECONDS,
    },
  };
}

// Use the actual Express routes and authentication without exposing a test listener.
export function transport(isLive) {
  const options = isLive ? live() : mock();
  const app = createApp({
    ...options,
    kioskRateLimitPerMinute: 500,
    corsOrigins: [],
    recapBaseUrl: "http://localhost:3001/r",
  });
  return async (path, body) => {
    const result = await requestInMemory(app, path, options.kioskToken, body);
    if (result.status >= 400)
      throw new Error("HTTP " + result.status + " " + (result.body?.error?.code ?? "error"));
    return result.body;
  };
}
