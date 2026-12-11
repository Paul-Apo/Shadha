/**
 * A visit with no writes for this long counts as ended: further writes to it
 * are rejected and the kiosk has to start a new session.
 */
export const SESSION_INACTIVITY_LIMIT_MS = 5 * 60 * 1000;
