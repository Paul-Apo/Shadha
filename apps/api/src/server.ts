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

const app = createApp({
  corsOrigins: env.CORS_ORIGINS,
  kioskToken: env.KIOSK_TOKEN,
  db: createDb(env),
  recapBaseUrl: env.PUBLIC_RECAP_BASE_URL,
  recapTtlDays: env.RECAP_TTL_DAYS,
  trustProxyHops: env.TRUST_PROXY_HOPS,
  logger,
});

app.listen(env.PORT, () => {
  logger.info(`API listening on http://localhost:${env.PORT}`);
});
