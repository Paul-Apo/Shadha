import { createHash, timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import { HttpError } from "./errors.js";

const HEADER = "x-kiosk-token";

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/**
 * Requires the kiosk's shared token in the x-kiosk-token header. Both sides are
 * hashed first so the comparison takes the same time whatever the length.
 */
export function requireKioskToken(expected: string): RequestHandler {
  const expectedDigest = digest(expected);
  return (req, _res, next) => {
    const provided = req.get(HEADER);
    if (provided === undefined || !timingSafeEqual(digest(provided), expectedDigest)) {
      next(new HttpError(401, "unauthorized", "Unauthorized"));
      return;
    }
    next();
  };
}
