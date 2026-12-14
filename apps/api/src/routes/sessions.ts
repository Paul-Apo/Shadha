import {
  createSessionRequestSchema,
  idParamsSchema,
  trialRequestSchema,
  updateSessionRequestSchema,
  type SessionResponse,
} from "@shada/shared";
import { Router } from "express";
import { SESSION_INACTIVITY_LIMIT_MS } from "../config.js";
import type { Db } from "../db/client.js";
import {
  createSession,
  getApprovedProduct,
  writeToActiveSession,
  type SessionChanges,
} from "../db/repositories/index.js";
import { notFound, sessionEnded } from "../http/errors.js";

import type { NotifyTrial } from "../notifications/orders.js";
export function sessionsRouter(db: Db, notifyTrial?: NotifyTrial): Router {
  const router = Router();

  /** Applies a write to an active session, or throws 404 / 409. */
  async function writeOrFail(rawId: unknown, changes: SessionChanges): Promise<SessionResponse> {
    const params = idParamsSchema.safeParse({ id: rawId });
    if (!params.success) throw notFound("Session not found");

    const result = await writeToActiveSession(
      db,
      params.data.id,
      changes,
      SESSION_INACTIVITY_LIMIT_MS,
    );
    if (result.status === "not_found") throw notFound("Session not found");
    if (result.status === "ended") throw sessionEnded();
    return { sessionId: result.session.id, language: result.session.language };
  }

  router.post("/sessions", async (req, res) => {
    const body = createSessionRequestSchema.parse(req.body);
    const session = await createSession(db, { kiosk_id: body.kioskId, language: body.language });
    // The recap token stays on the server until checkout.
    const response: SessionResponse = { sessionId: session.id, language: session.language };
    res.status(201).json(response);
  });

  router.post("/sessions/:id/trials", async (req, res) => {
    const { productId } = trialRequestSchema.parse(req.body);
    const product = await getApprovedProduct(db, productId, "en");
    if (!product?.in_stock) throw notFound("Trial unavailable");
    const { data: operator } = await db
      .from("maker_users")
      .select("maker_id")
      .eq("maker_id", product.maker_id)
      .maybeSingle()
      .throwOnError();
    if (!operator) throw notFound("Trial unavailable");
    const { sessionId } = await writeOrFail(req.params.id, {});
    // A simultaneous tap and voice call must only notify once.
    const { data } = await db
      .from("product_trials")
      .upsert(
        { session_id: sessionId, product_id: productId, maker_id: product.maker_id },
        { onConflict: "session_id,product_id", ignoreDuplicates: true },
      )
      .select("id")
      .maybeSingle()
      .throwOnError();
    if (data && notifyTrial)
      void Promise.resolve()
        .then(() => notifyTrial(product.maker_id, product.name))
        .catch(() => req.log?.warn("Trial alert failed"));
    res.status(204).end();
  });

  router.patch("/sessions/:id", async (req, res) => {
    const body = updateSessionRequestSchema.parse(req.body);
    res.json(await writeOrFail(req.params.id, { language: body.language }));
  });

  router.post("/sessions/:id/end", async (req, res) => {
    await writeOrFail(req.params.id, { end: true });
    res.status(204).end();
  });

  return router;
}
