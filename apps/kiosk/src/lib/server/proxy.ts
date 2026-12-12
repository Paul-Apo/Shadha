import "server-only";
import type { NextRequest } from "next/server";
import type { ServerEnv } from "./env";
import { PAIR_COOKIE, verifyPairing } from "./pairing";
import { matchProxyRoute } from "./proxy-routes";

const MAX_BODY_BYTES = 50 * 1024;
const MAX_QUERY_VALUE = 100;
const UPSTREAM_TIMEOUT_MS = 10_000;

/** Same shape as the API's errors, so the browser parses one format. */
export function errorResponse(status: number, code: string, message: string): Response {
  return Response.json(
    { error: { code, message, request_id: crypto.randomUUID() } },
    { status, headers: { "cache-control": "no-store" } },
  );
}

export interface ProxyDeps {
  env: Pick<ServerEnv, "API_URL" | "KIOSK_TOKEN" | "KIOSK_COOKIE_SECRET" | "KIOSK_ID">;
  fetch: typeof fetch;
}

/** Forwards one allowlisted call from a paired kiosk to the API, adding the kiosk token. */
export async function handleProxy(
  request: NextRequest,
  segments: readonly string[],
  deps: ProxyDeps,
): Promise<Response> {
  // Authenticate first, so unpaired callers learn nothing about which paths exist.
  const paired = await verifyPairing(
    request.cookies.get(PAIR_COOKIE)?.value,
    deps.env.KIOSK_COOKIE_SECRET,
  );
  if (!paired) return errorResponse(401, "unpaired", "This screen is not paired");

  const route = matchProxyRoute(request.method, segments);
  if (!route) return errorResponse(404, "not_found", "Not found");

  const upstream = new URL(`${deps.env.API_URL.replace(/\/+$/, "")}/${segments.join("/")}`);
  for (const name of route.query ?? []) {
    const value = request.nextUrl.searchParams.get(name);
    if (value !== null && value.length <= MAX_QUERY_VALUE) upstream.searchParams.set(name, value);
  }

  const headers: Record<string, string> = {
    accept: "application/json",
    "x-kiosk-token": deps.env.KIOSK_TOKEN,
  };
  let body: string | undefined;

  if (route.body) {
    if (!request.headers.get("content-type")?.startsWith("application/json")) {
      return errorResponse(415, "unsupported_media_type", "Send JSON");
    }
    const declared = Number(request.headers.get("content-length") ?? 0);
    if (declared > MAX_BODY_BYTES) return errorResponse(413, "too_large", "Body too large");
    const text = await request.text();
    if (text.length > MAX_BODY_BYTES) return errorResponse(413, "too_large", "Body too large");

    let json: unknown;
    try {
      json = JSON.parse(text);
    } catch {
      return errorResponse(400, "bad_request", "Body is not valid JSON");
    }
    const parsed = route.body.safeParse(json);
    if (!parsed.success) return errorResponse(400, "bad_request", "Invalid request body");

    const final = route.enrich
      ? route.enrich(parsed.data, { kioskId: deps.env.KIOSK_ID })
      : parsed.data;
    body = JSON.stringify(final);
    headers["content-type"] = "application/json";
  }

  let response: Response;
  try {
    response = await deps.fetch(upstream, {
      method: route.method,
      headers,
      ...(body !== undefined && { body }),
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(
        upstream.pathname.endsWith("chat/text") ? 18000 : UPSTREAM_TIMEOUT_MS,
      ),
    });
  } catch {
    return errorResponse(502, "upstream_unavailable", "The API could not be reached");
  }

  const out = new Headers({ "cache-control": "no-store" });
  const requestId = response.headers.get("x-request-id");
  if (requestId) out.set("x-request-id", requestId);

  if (response.status === 204) return new Response(null, { status: 204, headers: out });
  out.set("content-type", response.headers.get("content-type") ?? "application/json");
  return new Response(await response.arrayBuffer(), { status: response.status, headers: out });
}
