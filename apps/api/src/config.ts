/**
 * A visit with no writes for this long counts as ended: further writes to it
 * are rejected and the kiosk has to start a new session.
 */
export const SESSION_INACTIVITY_LIMIT_MS = 5 * 60 * 1000;

/** Requests per minute per IP on the kiosk's routes (the kiosk is one device). */
export const KIOSK_RATE_LIMIT_PER_MINUTE = 120;

/** Requests per minute per IP on the public recap routes, opened from visitors' phones. */
export const PUBLIC_RATE_LIMIT_PER_MINUTE = 30;

/** Largest JSON body the API accepts. A full basket is well under 5 kb. */
export const JSON_BODY_LIMIT = "50kb";
