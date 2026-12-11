import "server-only";
import { recapResponseSchema, recapTokenSchema, type RecapResponse } from "@shada/shared";
import type { Locale } from "@/lib/locale";
import { serverEnv } from "./env";

export type RecapResult =
  | { kind: "ok"; recap: RecapResponse }
  | { kind: "missing" }
  | { kind: "expired" }
  | { kind: "error" };

const TIMEOUT_MS = 8000;

/** Fetches a visitor's recap from the API. Public: no kiosk token is sent. */
export async function loadRecap(
  token: string,
  lang: Locale,
  deps: { apiUrl?: string; fetch?: typeof fetch } = {},
): Promise<RecapResult> {
  if (!recapTokenSchema.safeParse(token).success) return { kind: "missing" };
  const fetcher = deps.fetch ?? fetch;
  const url = new URL(`/recap/${token}`, deps.apiUrl ?? serverEnv().API_URL);
  url.searchParams.set("lang", lang);
  try {
    const res = await fetcher(url, {
      cache: "no-store",
      headers: { accept: "application/json" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (res.status === 404) return { kind: "missing" };
    if (res.status === 410) return { kind: "expired" };
    if (!res.ok) return { kind: "error" };
    const parsed = recapResponseSchema.safeParse(await res.json());
    return parsed.success ? { kind: "ok", recap: parsed.data } : { kind: "error" };
  } catch {
    return { kind: "error" };
  }
}
