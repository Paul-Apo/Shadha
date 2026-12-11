import cors from "cors";
import express from "express";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import type { Logger } from "pino";
import { pinoHttp } from "pino-http";
import { version } from "./version.js";

export interface AppOptions {
  /** Origins allowed to call the API from a browser. */
  corsOrigins: readonly string[];
  /** Request logger. Leave out in tests. */
  logger?: Logger;
}

export function createApp({ corsOrigins, logger }: AppOptions): express.Express {
  const app = express();

  // Hosting platforms sit behind one proxy; this makes rate limiting see the real client IP.
  app.set("trust proxy", 1);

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
  if (logger) {
    app.use(pinoHttp({ logger }));
  }
  app.use(express.json({ limit: "100kb" }));

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", version });
  });

  return app;
}
