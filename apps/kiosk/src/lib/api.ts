import {
  apiErrorSchema,
  catalogIndexItemSchema,
  checkoutResponseSchema,
  makerProfileSchema,
  productDetailSchema,
  productSummarySchema,
  sessionResponseSchema,
  type CatalogIndexItem,
  type CheckoutRequest,
  type CheckoutResponse,
  type Language,
  type MakerProfile,
  type ProductDetail,
  type ProductSearchQuery,
  type ProductSummary,
  type RecordEventRequest,
  type SessionResponse,
} from "@shada/shared";
import { cachedRead } from "@/offline/storage";
import { z } from "zod";

/**
 * - offline: the API (or the kiosk's proxy to it) could not be reached.
 * - http: the API answered with an error; `code` is its error code.
 * - invalid: the API answered with something that doesn't match the shared schema.
 */
export type ApiFailure =
  { kind: "offline" } | { kind: "http"; status: number; code: string } | { kind: "invalid" };

export type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiFailure };

export interface ApiHooks {
  /** Called after every request with whether the API was reachable. */
  onReachability?: (online: boolean) => void;
  /** Called when the proxy says this screen isn't paired. */
  onUnpaired?: () => void;
}

const UNREACHABLE = new Set([502, 503, 504]);
const noContent = z.undefined();

export function createApi(options: { base?: string; fetch?: typeof fetch; hooks?: ApiHooks } = {}) {
  const base = options.base ?? "/api/k";
  const doFetch = options.fetch ?? ((...args: Parameters<typeof fetch>) => fetch(...args));
  const hooks = options.hooks ?? {};

  async function request<T>(
    path: string,
    schema: z.ZodType<T>,
    init: { method?: "GET" | "POST" | "PATCH"; body?: unknown } = {},
  ): Promise<ApiResult<T>> {
    async function fallback(): Promise<ApiResult<T>> {
      hooks.onReachability?.(false);
      if (!init.method && typeof indexedDB !== "undefined") {
        const parsed = schema.safeParse(await cachedRead(path).catch(() => undefined));
        if (parsed.success) return { ok: true, data: parsed.data };
      }
      return { ok: false, error: { kind: "offline" } };
    }
    if (!options.fetch && typeof navigator !== "undefined" && !navigator.onLine) return fallback();
    let response: Response;
    try {
      response = await doFetch(`${base}${path}`, {
        method: init.method ?? "GET",
        headers: {
          accept: "application/json",
          ...(init.body !== undefined && { "content-type": "application/json" }),
        },
        ...(init.body !== undefined && { body: JSON.stringify(init.body) }),
        cache: "no-store",
      });
    } catch {
      return fallback();
    }

    if (UNREACHABLE.has(response.status)) {
      return fallback();
    }
    hooks.onReachability?.(true);

    if (!response.ok) {
      if (response.status === 401) hooks.onUnpaired?.();
      const parsed = apiErrorSchema.safeParse(await response.json().catch(() => null));
      const code = parsed.success ? parsed.data.error.code : "unknown";
      return { ok: false, error: { kind: "http", status: response.status, code } };
    }

    const json: unknown =
      response.status === 204 ? undefined : await response.json().catch(() => null);
    const parsed = schema.safeParse(json);
    return parsed.success
      ? { ok: true, data: parsed.data }
      : { ok: false, error: { kind: "invalid" } };
  }

  const q = (params: Record<string, string | number | undefined>) => {
    const search = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v !== undefined) search.set(k, String(v));
    return `?${search.toString()}`;
  };

  return {
    catalogIndex: (lang: Language): Promise<ApiResult<CatalogIndexItem[]>> =>
      request(`/catalog/index${q({ lang })}`, z.array(catalogIndexItemSchema)),

    searchProducts: (query: Partial<ProductSearchQuery>): Promise<ApiResult<ProductSummary[]>> =>
      request(`/products${q(query)}`, z.array(productSummarySchema)),

    product: (id: string, lang: Language): Promise<ApiResult<ProductDetail>> =>
      request(`/products/${encodeURIComponent(id)}${q({ lang })}`, productDetailSchema),

    maker: (id: string, lang: Language): Promise<ApiResult<MakerProfile>> =>
      request(`/makers/${encodeURIComponent(id)}${q({ lang })}`, makerProfileSchema),

    startSession: (language: Language): Promise<ApiResult<SessionResponse>> =>
      request("/sessions", sessionResponseSchema, { method: "POST", body: { language } }),

    updateSession: (id: string, language: Language): Promise<ApiResult<SessionResponse>> =>
      request(`/sessions/${encodeURIComponent(id)}`, sessionResponseSchema, {
        method: "PATCH",
        body: { language },
      }),

    endSession: (id: string): Promise<ApiResult<undefined>> =>
      request(`/sessions/${encodeURIComponent(id)}/end`, noContent, { method: "POST" }),

    checkout: (id: string, body: CheckoutRequest): Promise<ApiResult<CheckoutResponse>> =>
      request(`/sessions/${encodeURIComponent(id)}/checkout`, checkoutResponseSchema, {
        method: "POST",
        body,
      }),

    requestTrial: (id: string, productId: string): Promise<ApiResult<undefined>> =>
      request(`/sessions/${encodeURIComponent(id)}/trials`, noContent, {
        method: "POST",
        body: { productId },
      }),
    recordEvent: (body: RecordEventRequest): Promise<ApiResult<undefined>> =>
      request("/events", noContent, { method: "POST", body }),
  };
}

export type KioskApi = ReturnType<typeof createApi>;
