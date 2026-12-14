import { operatorRouter } from "./routes/operator.js";
import { adminRouter, type AdminConfig } from "./admin/router.js";
import { orderSyncRouter } from "./routes/order-sync.js";
import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import {
  JSON_BODY_LIMIT,
  KIOSK_RATE_LIMIT_PER_MINUTE,
  PUBLIC_RATE_LIMIT_PER_MINUTE,
} from "./config.js";
import type { Db } from "./db/client.js";
import { errorHandler, notFoundHandler } from "./http/error-handler.js";
import { requireKioskToken } from "./http/kiosk-auth.js";
import { logSafeUrl } from "./http/log-url.js";
import { requestId } from "./http/request-id.js";
import { catalogRouter } from "./routes/catalog.js";
import { checkoutRouter } from "./routes/checkout.js";
import { eventsRouter } from "./routes/events.js";
import { makersRouter } from "./routes/makers.js";
import { recapRouter } from "./routes/recap.js";
import { sessionsRouter } from "./routes/sessions.js";
import { buildOpenApiSpec } from "./openapi.js";
import { voiceRouter } from "./realtime/router.js";
import type { VoiceConfig } from "./ai/openai.js";
import { version } from "./version.js";

import type { NotifyOrder, NotifyTrial } from "./notifications/orders.js";
export interface AppOptions {
  notifyOrder?: NotifyOrder;
  notifyTrial?: NotifyTrial;
  /** Origins allowed to call the API from a browser. */
  corsOrigins: readonly string[];
  /** The shared secret kiosk requests must send in x-kiosk-token. */
  kioskToken: string;
  /** Server-side database client (service role). */
  db: Db;
  /** Base URL of the visitor's recap page; the recap token is appended. */
  recapBaseUrl: string;
  /** Days a recap link keeps working. Defaults to 90. */
  recapTtlDays?: number;
  /** Proxies in front of the API whose X-Forwarded-For can be trusted. Defaults to 1. */
  trustProxyHops?: number;
  /** Requests per minute per IP on kiosk routes. */
  kioskRateLimitPerMinute?: number;
  /** Requests per minute per IP on the public recap routes. */
  publicRateLimitPerMinute?: number;
  /** Request logger. Leave out in tests. */
  logger?: Logger;
  voice?: VoiceConfig;
  admin?: AdminConfig;
}

function perMinute(limit: number) {
  return rateLimit({ windowMs: 60_000, limit, standardHeaders: "draft-8", legacyHeaders: false });
}

export function createApp({
  corsOrigins,
  kioskToken,
  db,
  recapBaseUrl,
  recapTtlDays = 90,
  trustProxyHops = 1,
  kioskRateLimitPerMinute = KIOSK_RATE_LIMIT_PER_MINUTE,
  publicRateLimitPerMinute = PUBLIC_RATE_LIMIT_PER_MINUTE,
  logger,
  voice,
  admin,
  notifyOrder,
  notifyTrial,
}: AppOptions): express.Express {
  const app = express();

  // The host's proxy sets X-Forwarded-For. Trusting exactly that many hops lets
  // the rate limiter see the real client IP without letting clients spoof it.
  app.set("trust proxy", trustProxyHops);

  app.use(requestId);
  if (logger) {
    app.use(
      pinoHttp({
        logger,
        genReqId: (_req, res) => String(res.getHeader("x-request-id")),
        // Log what happened, not who did it: no IP addresses, user agents,
        // headers, query strings or recap tokens.
        serializers: {
          req: (req: { id: unknown; method: string; url: string }) => ({
            id: req.id,
            method: req.method,
            url: logSafeUrl(req.url),
          }),
          res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
        },
        redact: ['req.headers["x-kiosk-token"]', "req.headers.authorization", "req.headers.cookie"],
      }),
    );
  }
  app.use(helmet());
  if (admin) {
    app.use(
      "/admin",
      cors({
        origin: [...admin.origins],
        methods: ["GET", "POST", "PATCH"],
        allowedHeaders: ["authorization", "content-type"],
      }),
      perMinute(90),
      express.json({ limit: JSON_BODY_LIMIT }),
      adminRouter(admin),
      notFoundHandler,
    );
  }
  app.use(
    cors({
      origin(origin, callback) {
        // Requests without an Origin header (curl, server-to-server) aren't subject to CORS.
        callback(null, origin === undefined || corsOrigins.includes(origin));
      },
      methods: ["GET", "POST", "PATCH"],
      allowedHeaders: ["content-type", "x-kiosk-token", "x-request-id"],
      exposedHeaders: ["x-request-id"],
      maxAge: 600,
    }),
  );

  // Health checks come from the host and are never rate limited.
  app.get("/health", (_req, res) => {
    res.json({ status: "ok", version });
  });

  app.use(express.json({ limit: JSON_BODY_LIMIT }));

  // Public API description.
  const spec = buildOpenApiSpec();
  app.get("/openapi.json", perMinute(publicRateLimitPerMinute), (_req, res) => {
    res.json(spec);
  });

  // Public, from the visitor's phone. Rate limited harder than the rest. The
  // limiter keeps IPs in memory only for the one-minute window; they're never stored.
  app.use(["/recap", "/r"], perMinute(publicRateLimitPerMinute));
  app.use(recapRouter(db, recapTtlDays));

  // Kiosk only. Everything below this point needs the kiosk token, including
  // unknown paths, so add public routes above it.
  const kiosk = express.Router();
  kiosk.use(perMinute(kioskRateLimitPerMinute));
  kiosk.use(requireKioskToken(kioskToken));
  kiosk.use(catalogRouter(db));
  kiosk.use(makersRouter(db));
  kiosk.use(orderSyncRouter(db, notifyOrder));
  kiosk.use(operatorRouter(db));
  kiosk.use(sessionsRouter(db, notifyTrial));
  kiosk.use(checkoutRouter(db, recapBaseUrl, notifyOrder));
  kiosk.use(eventsRouter(db));
  kiosk.use(voiceRouter(db, voice));
  app.use(kiosk);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
