import { recordEventRequestSchema } from "@shada/shared";
import { Router } from "express";
import { SESSION_INACTIVITY_LIMIT_MS } from "../config.js";
import type { Db } from "../db/client.js";
import { getApprovedProduct, recordEvent, writeToActiveSession } from "../db/repositories/index.js";
import { HttpError, notFound } from "../http/errors.js";

export function eventsRouter(db: Db): Router {
  const router = Router();

  /** Records an anonymous kiosk event. Stores no IP address or user agent. */
  router.post("/events", async (req, res) => {
    const body = recordEventRequestSchema.parse(req.body);

    const product = body.productId ? await getApprovedProduct(db, body.productId, "en") : null;
    if (body.productId && !product) {
      throw new HttpError(400, "invalid_request", "productId: unknown product");
    }

    // An event is activity: it keeps the visit alive, and is refused once the visit has ended.
    const result = await writeToActiveSession(db, body.sessionId, {}, SESSION_INACTIVITY_LIMIT_MS);
    if (result.status === "not_found") throw notFound("Session not found");
    if (result.status === "ended") {
      throw new HttpError(409, "session_ended", "This visit has ended. Start a new session.");
    }

    await recordEvent(db, {
      session_id: body.sessionId,
      type: body.type,
      product_id: product?.id ?? null,
      maker_id: product?.maker_id ?? null,
    });
    res.status(204).end();
  });

  return router;
}
