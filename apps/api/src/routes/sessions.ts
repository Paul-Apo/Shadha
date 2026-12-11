import {
  createSessionRequestSchema,
  idParamsSchema,
  updateSessionRequestSchema,
  type SessionResponse,
} from "@shada/shared";
import { Router } from "express";
import { SESSION_INACTIVITY_LIMIT_MS } from "../config.js";
import type { Db } from "../db/client.js";
import {
  createSession,
  writeToActiveSession,
  type SessionChanges,
} from "../db/repositories/index.js";
import { HttpError, notFound } from "../http/errors.js";

export function sessionsRouter(db: Db): Router {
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
    if (result.status === "ended") {
      throw new HttpError(409, "session_ended", "This visit has ended. Start a new session.");
    }
    return { sessionId: result.session.id, language: result.session.language };
  }

  router.post("/sessions", async (req, res) => {
    const body = createSessionRequestSchema.parse(req.body);
    const session = await createSession(db, { kiosk_id: body.kioskId, language: body.language });
    // The recap token stays on the server until checkout.
    const response: SessionResponse = { sessionId: session.id, language: session.language };
    res.status(201).json(response);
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
