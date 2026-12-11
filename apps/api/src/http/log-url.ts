const TOKEN_SEGMENT = /\/[0-9a-f]{32}(?=\/|$)/gi;

/**
 * The URL as it may appear in logs: the path only, with recap tokens masked.
 * A recap token opens a visitor's recap, so it must never be logged, and the
 * query string can hold what a visitor searched for, so it's dropped too.
 */
export function logSafeUrl(url: string): string {
  const path = url.split(/[?#]/, 1)[0] ?? "";
  return path.replace(TOKEN_SEGMENT, "/:token");
}
