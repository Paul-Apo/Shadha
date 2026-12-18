/**
 * MediaPipe's library posts usage statistics (timings, never images) to Google every minute.
 * Camera presence must send nothing anywhere, so those requests are refused before they leave the
 * browser. Installed once, before the detector loads.
 */
export const BLOCKED_HOSTS = ["odml.pa.googleapis.com"] as const;

type Fetch = typeof fetch;

export function isBlocked(input: RequestInfo | URL, base = "http://localhost/"): boolean {
  try {
    const href = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    const host = new URL(href, base).hostname;
    return BLOCKED_HOSTS.some((blocked) => host === blocked || host.endsWith("." + blocked));
  } catch {
    return false;
  }
}

const GUARDED = Symbol.for("shada.presence.networkGuard");

export function installNetworkGuard(target: { fetch: Fetch } = window) {
  const marked = target as { fetch: Fetch } & Record<symbol, unknown>;
  if (marked[GUARDED]) return;
  const original = target.fetch.bind(target);
  target.fetch = ((input: RequestInfo | URL, init?: RequestInit) =>
    isBlocked(input, typeof location === "undefined" ? undefined : location.href)
      ? Promise.reject(new TypeError("Blocked: camera presence sends nothing off this screen."))
      : original(input, init)) as Fetch;
  marked[GUARDED] = true;
}
