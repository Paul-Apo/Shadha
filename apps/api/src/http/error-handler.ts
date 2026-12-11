import type { ApiError } from "@shada/shared";
import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import { HttpError, notFound } from "./errors.js";
import { getRequestId } from "./request-id.js";

/** Turns unknown routes into a 404 error. */
export const notFoundHandler: RequestHandler = (_req, _res, next) => {
  next(notFound());
};

/**
 * The last middleware. Sends `{ error: { code, message, request_id } }` and
 * never a stack trace or database detail. Unexpected errors are logged with
 * the request id so they can be found later.
 */
export const errorHandler: ErrorRequestHandler = (error: unknown, req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }

  let status = 500;
  let code = "internal_error";
  let message = "Something went wrong";

  if (error instanceof HttpError) {
    ({ status, code, message } = error);
  } else if (error instanceof ZodError) {
    status = 400;
    code = "invalid_request";
    message = error.issues
      .map((issue) =>
        issue.path.length ? `${issue.path.join(".")}: ${issue.message}` : issue.message,
      )
      .join("; ");
  } else if (isBodyParserError(error)) {
    status = error.status;
    code = "invalid_request";
    message = "Invalid request body";
  }

  if (status >= 500) {
    req.log?.error({ err: error }, "request failed");
  }

  const body: ApiError = { error: { code, message, request_id: getRequestId(res) } };
  res.status(status).json(body);
};

function isBodyParserError(error: unknown): error is { status: number; type: string } {
  return (
    typeof error === "object" &&
    error !== null &&
    "type" in error &&
    "status" in error &&
    typeof error.status === "number" &&
    error.status >= 400 &&
    error.status < 500
  );
}
