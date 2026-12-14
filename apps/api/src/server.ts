import { orderNotifier, trialNotifier } from "./notifications/orders.js";
import { pino } from "pino";
import { createApp } from "./app.js";
import { createDb } from "./db/client.js";
import { parseEnv } from "./env.js";

// Load apps/api/.env when it exists. In production the host provides the variables.
try {
  process.loadEnvFile();
} catch (error) {
  if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
}

const logger = pino({ level: process.env.LOG_LEVEL ?? "info" });

let env;
try {
  env = parseEnv(process.env);
} catch (error) {
  logger.fatal((error as Error).message);
  process.exit(1);
}

const db = createDb(env);
const app = createApp({
  corsOrigins: env.CORS_ORIGINS,
  kioskToken: env.KIOSK_TOKEN,
  db,
  notifyOrder: orderNotifier(db, env),
  notifyTrial: trialNotifier(db, env),
  admin: {
    pushKey: env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT ? env.VAPID_PUBLIC_KEY : undefined,
    url: env.SUPABASE_URL,
    anonKey: env.SUPABASE_ANON_KEY,
    origins: env.CORS_ORIGINS,
  },
  recapBaseUrl: env.PUBLIC_RECAP_BASE_URL,
  recapTtlDays: env.RECAP_TTL_DAYS,
  trustProxyHops: env.TRUST_PROXY_HOPS,
  logger,
  voice: {
    apiKey: env.OPENAI_API_KEY,
    realtimeModel: env.OPENAI_REALTIME_MODEL,
    textModel: env.OPENAI_TEXT_MODEL,
    transcriptionModel: env.OPENAI_TRANSCRIPTION_MODEL,
    voice: env.OPENAI_TTS_VOICE,
    personaGender: env.CAMEL_PERSONA_GENDER,
    enabled: env.VOICE_ENABLED,
    maxSeconds: env.OPENAI_SESSION_MAX_SECONDS,
    onUpstreamError: (detail) => logger.error({ openai: detail }, "OpenAI request failed"),
  },
});

app.listen(env.PORT, () => {
  logger.info(`API listening on http://localhost:${env.PORT}`);
});
