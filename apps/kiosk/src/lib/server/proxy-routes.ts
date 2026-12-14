import {
  syncOrderSchema,
  trialRequestSchema,
  checkoutRequestSchema,
  realtimeRequestSchema,
  textChatRequestSchema,
  voiceToolRequestSchema,
  voiceUsageSchema,
  languageSchema,
  recordEventRequestSchema,
  updateSessionRequestSchema,
} from "@shada/shared";
import { z } from "zod";

export type ProxyMethod = "GET" | "POST" | "PATCH";

/** One API call the kiosk browser may make through /api/k/*. Anything else is refused. */
export interface ProxyRoute {
  method: ProxyMethod;
  pattern: RegExp;
  /** Query parameters forwarded as-is (GET only). */
  query?: readonly string[];
  /** Validates the browser's JSON body; omitted means the route takes no body. */
  body?: z.ZodType;
  /** Adds server-side fields to the validated body. */
  enrich?: (body: unknown, ctx: { kioskId: string }) => unknown;
}

const UUID = "[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}";
const LANG = ["lang"] as const;

/** The browser only picks the language; the kiosk id comes from the server's env. */
export const startSessionBodySchema = z.object({ language: languageSchema }).strict();

export const PROXY_ROUTES: readonly ProxyRoute[] = [
  { method: "GET", pattern: /^offline\/catalog$/, query: LANG },
  {
    method: "POST",
    pattern: /^orders\/sync$/,
    body: syncOrderSchema,
    enrich: (body, { kioskId }) => ({ ...(body as object), kioskId }),
  },
  { method: "GET", pattern: /^catalog\/index$/, query: [...LANG, "summary"] },
  {
    method: "GET",
    pattern: /^products$/,
    query: ["lang", "q", "category", "strength", "occasion", "max_price"],
  },
  { method: "GET", pattern: new RegExp(`^products/${UUID}$`), query: LANG },
  { method: "GET", pattern: new RegExp(`^makers/${UUID}$`), query: LANG },
  {
    method: "POST",
    pattern: /^sessions$/,
    body: startSessionBodySchema,
    enrich: (body, { kioskId }) => ({ ...(body as object), kioskId }),
  },
  {
    method: "PATCH",
    pattern: new RegExp(`^sessions/${UUID}$`),
    body: updateSessionRequestSchema.strict(),
  },
  { method: "POST", pattern: new RegExp(`^sessions/${UUID}/end$`) },
  { method: "POST", pattern: new RegExp(`^sessions/${UUID}/trials$`), body: trialRequestSchema },
  {
    method: "POST",
    pattern: new RegExp(`^sessions/${UUID}/checkout$`),
    body: checkoutRequestSchema,
  },
  { method: "GET", pattern: /^realtime\/health$/ },
  { method: "POST", pattern: /^realtime\/(session|language)$/, body: realtimeRequestSchema },
  { method: "POST", pattern: /^realtime\/usage$/, body: voiceUsageSchema },
  { method: "POST", pattern: /^chat\/text$/, body: textChatRequestSchema },
  {
    method: "POST",
    pattern: /^tools\/(search_products|get_product|get_maker)$/,
    body: voiceToolRequestSchema,
  },
  { method: "POST", pattern: /^events$/, body: recordEventRequestSchema.strict() },
];

/** Finds the allowlisted route for a method and path segments, or null. */
export function matchProxyRoute(method: string, segments: readonly string[]): ProxyRoute | null {
  // Each segment must be plain: no empty, dot or encoded-slash tricks.
  if (segments.length === 0 || segments.some((s) => !/^[A-Za-z0-9_-]+$/.test(s))) return null;
  const path = segments.join("/");
  return PROXY_ROUTES.find((r) => r.method === method && r.pattern.test(path)) ?? null;
}
