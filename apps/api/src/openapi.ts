import {
  apiErrorSchema,
  catalogIndexItemSchema,
  catalogIndexQuerySchema,
  catalogWithSummarySchema,
  checkoutRequestSchema,
  checkoutResponseSchema,
  createSessionRequestSchema,
  idParamsSchema,
  langQuerySchema,
  makerProfileSchema,
  productDetailSchema,
  productSearchQuerySchema,
  productSummarySchema,
  recapParamsSchema,
  recapQuerySchema,
  recapResponseSchema,
  recordEventRequestSchema,
  reorderParamsSchema,
  sessionResponseSchema,
  updateSessionRequestSchema,
} from "@shada/shared";
import { z } from "zod";
import { version } from "./version.js";

type JsonSchema = Record<string, unknown>;

/** JSON Schema (2020-12, as OpenAPI 3.1 uses) for a zod schema, as clients send or receive it. */
function jsonSchema(schema: z.ZodType, io: "input" | "output"): JsonSchema {
  const { $schema: _ignored, ...rest } = z.toJSONSchema(schema, {
    io,
    unrepresentable: "any",
  }) as JsonSchema;
  return rest;
}

const healthResponseSchema = z.object({ status: z.literal("ok"), version: z.string() });

const components = {
  ApiError: apiErrorSchema,
  CatalogIndexItem: catalogIndexItemSchema,
  CatalogWithSummary: catalogWithSummarySchema,
  ProductSummary: productSummarySchema,
  ProductDetail: productDetailSchema,
  MakerProfile: makerProfileSchema,
  CreateSessionRequest: createSessionRequestSchema,
  UpdateSessionRequest: updateSessionRequestSchema,
  SessionResponse: sessionResponseSchema,
  CheckoutRequest: checkoutRequestSchema,
  CheckoutResponse: checkoutResponseSchema,
  RecordEventRequest: recordEventRequestSchema,
  RecapResponse: recapResponseSchema,
  HealthResponse: healthResponseSchema,
} as const;
type ComponentName = keyof typeof components;

const REQUEST_COMPONENTS = new Set<ComponentName>([
  "CreateSessionRequest",
  "UpdateSessionRequest",
  "CheckoutRequest",
  "RecordEventRequest",
]);

const ref = (name: ComponentName) => ({ $ref: `#/components/schemas/${name}` });
const json = (name: ComponentName | { type: "array"; items: ComponentName }) => ({
  "application/json": {
    schema: typeof name === "string" ? ref(name) : { type: "array", items: ref(name.items) },
  },
});
const errorResponse = (description: string) => ({ description, content: json("ApiError") });

function parameters(where: "path" | "query", schema: z.ZodObject): JsonSchema[] {
  const converted = jsonSchema(schema, "input");
  const properties = (converted.properties ?? {}) as Record<string, JsonSchema>;
  const required = new Set((converted.required ?? []) as string[]);
  return Object.entries(properties).map(([name, propertySchema]) => ({
    name,
    in: where,
    required: where === "path" || required.has(name),
    schema: propertySchema,
  }));
}

interface Operation {
  method: "get" | "post" | "patch";
  path: string;
  summary: string;
  auth: "kiosk" | "public";
  pathParams?: z.ZodObject;
  query?: z.ZodObject;
  body?: ComponentName;
  responses: Record<string, unknown>;
}

const KIOSK_ERRORS = {
  "401": errorResponse("Missing or wrong kiosk token"),
  "429": errorResponse("Too many requests"),
};

const operations: Operation[] = [
  {
    method: "get",
    path: "/health",
    summary: "Health check",
    auth: "public",
    responses: { "200": { description: "The API is up", content: json("HealthResponse") } },
  },
  {
    method: "get",
    path: "/catalog/index",
    summary: "A compact list of every approved product",
    auth: "kiosk",
    query: catalogIndexQuerySchema,
    responses: {
      "200": {
        description: "Approved products",
        content: {
          "application/json": {
            schema: {
              oneOf: [{ type: "array", items: ref("CatalogIndexItem") }, ref("CatalogWithSummary")],
            },
          },
        },
      },
    },
  },
  {
    method: "get",
    path: "/products",
    summary: "Search approved products",
    auth: "kiosk",
    query: productSearchQuerySchema,
    responses: {
      "200": {
        description: "Matching products",
        content: json({ type: "array", items: "ProductSummary" }),
      },
      "400": errorResponse("Invalid filters"),
    },
  },
  {
    method: "get",
    path: "/products/{id}",
    summary: "One approved product with its approved FAQ and maker",
    auth: "kiosk",
    pathParams: idParamsSchema,
    query: langQuerySchema,
    responses: {
      "200": { description: "The product", content: json("ProductDetail") },
      "404": errorResponse("Unknown or unapproved product"),
    },
  },
  {
    method: "get",
    path: "/makers/{id}",
    summary: "A maker's profile with contacts consented for the screen",
    auth: "kiosk",
    pathParams: idParamsSchema,
    query: langQuerySchema,
    responses: {
      "200": { description: "The maker", content: json("MakerProfile") },
      "404": errorResponse("Unknown maker"),
    },
  },
  {
    method: "post",
    path: "/sessions",
    summary: "Start a visit",
    auth: "kiosk",
    body: "CreateSessionRequest",
    responses: {
      "201": { description: "The new visit", content: json("SessionResponse") },
      "400": errorResponse("Invalid body"),
    },
  },
  {
    method: "patch",
    path: "/sessions/{id}",
    summary: "Switch a visit's language",
    auth: "kiosk",
    pathParams: idParamsSchema,
    body: "UpdateSessionRequest",
    responses: {
      "200": { description: "The updated visit", content: json("SessionResponse") },
      "400": errorResponse("Invalid body"),
      "404": errorResponse("Unknown visit"),
      "409": errorResponse("The visit has ended or been idle for 5 minutes (session_ended)"),
    },
  },
  {
    method: "post",
    path: "/sessions/{id}/end",
    summary: "End a visit",
    auth: "kiosk",
    pathParams: idParamsSchema,
    responses: {
      "204": { description: "Ended" },
      "404": errorResponse("Unknown visit"),
      "409": errorResponse("Already ended (session_ended)"),
    },
  },
  {
    method: "post",
    path: "/sessions/{id}/checkout",
    summary: "Hand the basket to the makers: one order per maker",
    auth: "kiosk",
    pathParams: idParamsSchema,
    body: "CheckoutRequest",
    responses: {
      "201": { description: "The orders and the recap URL", content: json("CheckoutResponse") },
      "400": errorResponse("Invalid basket or unknown product"),
      "404": errorResponse("Unknown visit"),
      "409": errorResponse("The visit has ended (session_ended) or a product is out of stock"),
    },
  },
  {
    method: "post",
    path: "/events",
    summary: "Record an anonymous event",
    auth: "kiosk",
    body: "RecordEventRequest",
    responses: {
      "204": { description: "Recorded" },
      "400": errorResponse("Invalid body or unknown product"),
      "404": errorResponse("Unknown visit"),
      "409": errorResponse("The visit has ended (session_ended)"),
    },
  },
  {
    method: "get",
    path: "/recap/{token}",
    summary: "A visitor's recap, opened from the QR code",
    auth: "public",
    pathParams: recapParamsSchema,
    query: recapQuerySchema,
    responses: {
      "200": { description: "The recap", content: json("RecapResponse") },
      "404": errorResponse("Unknown token"),
      "410": errorResponse("The recap has expired (recap_expired)"),
      "429": errorResponse("Too many requests"),
    },
  },
  {
    method: "get",
    path: "/r/{token}/instagram/{makerId}",
    summary: "Access a consented recap instagram link",
    auth: "public",
    pathParams: reorderParamsSchema,
    query: recapQuerySchema,
    responses: {
      "302": { description: "Redirect to Instagram" },
      "404": errorResponse("Unknown contact"),
      "410": errorResponse("Expired recap"),
      "429": errorResponse("Too many requests"),
    },
  },
  {
    method: "get",
    path: "/r/{token}/vcard/{makerId}",
    summary: "Access a consented recap vcard link",
    auth: "public",
    pathParams: reorderParamsSchema,
    query: recapQuerySchema,
    responses: {
      "200": { description: "Download a vCard" },
      "404": errorResponse("Unknown contact"),
      "410": errorResponse("Expired recap"),
      "429": errorResponse("Too many requests"),
    },
  },
  {
    method: "get",
    path: "/r/{token}/reorder/{makerId}",
    summary: "Count a reorder tap and redirect to the maker's WhatsApp",
    auth: "public",
    pathParams: reorderParamsSchema,
    responses: {
      "302": {
        description: "Redirect to https://wa.me/ with a ready-made message",
        headers: { Location: { schema: { type: "string", pattern: "^https://wa\\.me/" } } },
      },
      "404": errorResponse("Unknown token, or the maker has no consented WhatsApp contact"),
      "410": errorResponse("The recap has expired (recap_expired)"),
      "429": errorResponse("Too many requests"),
    },
  },
];

/** The API's OpenAPI 3.1 description, generated from the shared zod schemas. */
export function buildOpenApiSpec() {
  const paths: Record<string, Record<string, unknown>> = {};
  for (const op of operations) {
    const params = [
      ...(op.pathParams ? parameters("path", op.pathParams) : []),
      ...(op.query ? parameters("query", op.query) : []),
    ];
    (paths[op.path] ??= {})[op.method] = {
      summary: op.summary,
      ...(op.auth === "kiosk" ? { security: [{ kioskToken: [] }] } : { security: [] }),
      ...(params.length > 0 && { parameters: params }),
      ...(op.body && { requestBody: { required: true, content: json(op.body) } }),
      responses: op.auth === "kiosk" ? { ...op.responses, ...KIOSK_ERRORS } : op.responses,
    };
  }

  const schemas = Object.fromEntries(
    (Object.keys(components) as ComponentName[]).map((name) => [
      name,
      jsonSchema(components[name], REQUEST_COMPONENTS.has(name) ? "input" : "output"),
    ]),
  );

  return {
    openapi: "3.1.0",
    info: {
      title: "Shada API",
      version,
      description:
        "Catalog, visit, checkout and recap API for the Shada kiosk. Kiosk endpoints need the x-kiosk-token header; recap links are public.",
    },
    paths,
    components: {
      schemas,
      securitySchemes: {
        kioskToken: { type: "apiKey", in: "header", name: "x-kiosk-token" },
      },
    },
  };
}
