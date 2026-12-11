import { randomUUID } from "node:crypto";
import type { RequestHandler, Response } from "express";

const HEADER = "x-request-id";
const SAFE_ID = /^[A-Za-z0-9-]{8,64}$/;

/**
 * Gives every request an id: the caller's x-request-id if it looks safe,
 * otherwise a new UUID. It's echoed in the response header and in error bodies.
 */
export const requestId: RequestHandler = (req, res, next) => {
  const incoming = req.get(HEADER);
  const id = incoming && SAFE_ID.test(incoming) ? incoming : randomUUID();
  res.locals.requestId = id;
  res.setHeader(HEADER, id);
  next();
};

export function getRequestId(res: Response): string {
  const id: unknown = res.locals.requestId;
  return typeof id === "string" ? id : "unknown";
}
