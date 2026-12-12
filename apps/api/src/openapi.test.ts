import { describe, expect, it } from "vitest";
import { buildOpenApiSpec } from "./openapi.js";

const spec = buildOpenApiSpec();

function refs(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(refs);
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, inner]) =>
    key === "$ref" && typeof inner === "string" ? [inner] : refs(inner),
  );
}

describe("OpenAPI spec", () => {
  it("documents every endpoint", () => {
    const documented = Object.entries(spec.paths).flatMap(([path, methods]) =>
      Object.keys(methods).map((method) => `${method.toUpperCase()} ${path}`),
    );
    expect(documented.sort()).toEqual(
      [
        "GET /health",
        "GET /catalog/index",
        "GET /products",
        "GET /products/{id}",
        "GET /makers/{id}",
        "POST /sessions",
        "PATCH /sessions/{id}",
        "POST /sessions/{id}/end",
        "POST /sessions/{id}/checkout",
        "POST /events",
        "GET /recap/{token}",
        "GET /r/{token}/vcard/{makerId}",
        "GET /r/{token}/instagram/{makerId}",
        "GET /r/{token}/reorder/{makerId}",
      ].sort(),
    );
  });

  it("marks kiosk endpoints as needing the token and recap links as public", () => {
    const op = (path: string, method: string) =>
      (spec.paths[path] as Record<string, { security: unknown[] }>)[method];
    expect(op("/products", "get")?.security).toEqual([{ kioskToken: [] }]);
    expect(op("/recap/{token}", "get")?.security).toEqual([]);
    expect(op("/health", "get")?.security).toEqual([]);
  });

  it("has a schema for every reference", () => {
    const names = Object.keys(spec.components.schemas);
    for (const ref of refs(spec.paths)) {
      expect(names).toContain(ref.replace("#/components/schemas/", ""));
    }
  });

  it("describes request bodies from the shared schemas", () => {
    const checkout = spec.components.schemas.CheckoutRequest as {
      properties: { items: { maxItems: number } };
    };
    expect(checkout.properties.items.maxItems).toBe(30);
  });
});
