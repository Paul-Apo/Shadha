import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import type { Db } from "./db/client.js";
import { errorHandler, notFoundHandler } from "./http/error-handler.js";
import { requireKioskToken } from "./http/kiosk-auth.js";
import { requestId } from "./http/request-id.js";
import { catalogRouter } from "./routes/catalog.js";
import { checkoutRouter } from "./routes/checkout.js";
import { eventsRouter } from "./routes/events.js";
import { makersRouter } from "./routes/makers.js";
import { recapRouter } from "./routes/recap.js";
import { sessionsRouter } from "./routes/sessions.js";
import { version } from "./version.js";

export interface AppOptions {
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
  /** Requests per minute per IP on the public recap routes. Defaults to 30. */
  publicRateLimitPerMinute?: number;
  /** Request logger. Leave out in tests. */
  logger?: Logger;
}

export function createApp({
  corsOrigins,
  kioskToken,
  db,
  recapBaseUrl,
  recapTtlDays = 90,
  publicRateLimitPerMinute = 30,
  logger,
}: AppOptions): express.Express {
  const app = express();

  // Hosting platforms sit behind one proxy; this makes rate limiting see the real client IP.
  app.set("trust proxy", 1);

  app.use(requestId);
  if (logger) {
    app.use(
      pinoHttp({
        logger,
        genReqId: (_req, res) => String(res.getHeader("x-request-id")),
        // Log what happened, not who did it: no IP addresses, user agents or headers.
        serializers: {
          req: (req: { id: unknown; method: string; url: string }) => ({
            id: req.id,
            method: req.method,
            url: req.url,
          }),
          res: (res: { statusCode: number }) => ({ statusCode: res.statusCode }),
        },
        redact: ['req.headers["x-kiosk-token"]', "req.headers.authorization", "req.headers.cookie"],
      }),
    );
  }
  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        // Requests without an Origin header (curl, server-to-server) aren't subject to CORS.
        callback(null, origin === undefined || corsOrigins.includes(origin));
      },
    }),
  );
  app.use(
    rateLimit({
      windowMs: 60_000,
      limit: 120,
      standardHeaders: "draft-8",
      legacyHeaders: false,
    }),
  );
  app.use(express.json({ limit: "100kb" }));

  // Public
  app.get("/health", (_req, res) => {
    res.json({ status: "ok", version });
  });

  // Public, from the visitor's phone. Rate limited harder than the rest. The
  // limiter keeps IPs in memory only for the one-minute window; they're never stored.
  const publicLimiter = rateLimit({
    windowMs: 60_000,
    limit: publicRateLimitPerMinute,
    standardHeaders: "draft-8",
    legacyHeaders: false,
  });
  app.use(["/recap", "/r"], publicLimiter);
  app.use(recapRouter(db, recapTtlDays));

  // Kiosk only. Everything below this point needs the kiosk token, including
  // unknown paths, so add public routes above it.
  const kiosk = express.Router();
  kiosk.use(requireKioskToken(kioskToken));
  kiosk.use(catalogRouter(db));
  kiosk.use(makersRouter(db));
  kiosk.use(sessionsRouter(db));
  kiosk.use(checkoutRouter(db, recapBaseUrl));
  kiosk.use(eventsRouter(db));
  app.use(kiosk);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
