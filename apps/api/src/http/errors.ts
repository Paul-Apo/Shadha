/** An error with a status code and a message that is safe to show the client. */
export class HttpError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = "HttpError";
    this.status = status;
    this.code = code;
  }
}

export const notFound = (message = "Not found") => new HttpError(404, "not_found", message);

export const sessionEnded = () =>
  new HttpError(409, "session_ended", "This visit has ended. Start a new session.");
