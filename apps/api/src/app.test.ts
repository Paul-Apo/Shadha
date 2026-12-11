import { Writable } from "node:stream";
import { pino } from "pino";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createClient } from "@supabase/supabase-js";
import { createApp } from "./app.js";

const TOKEN = "t".repeat(40);
// A database whose every query fails with an internal error message.
const failingDb = createClient("http://db.invalid", "unused", {
  auth: { persistSession: false, autoRefreshToken: false },
  global: {
    fetch: async () =>
      new Response(
        JSON.stringify({ message: "relation secret_internal_table does not exist", code: "42P01" }),
        { status: 400, headers: { "content-type": "application/json" } },
      ),
  },
});

const app = createApp({
  corsOrigins: ["http://localhost:3000"],
  kioskToken: TOKEN,
  recapBaseUrl: "http://localhost:3000/r",
  db: failingDb,
});

describe("GET /health", () => {
  it("returns ok and the version without a token", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok", version: expect.any(String) });
  });

  it("sets security headers", async () => {
    const res = await request(app).get("/health");
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-powered-by"]).toBeUndefined();
  });
});

describe("request ids", () => {
  it("adds a request id to every response", async () => {
    const res = await request(app).get("/health");
    expect(res.headers["x-request-id"]).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("keeps a safe incoming request id and replaces an unsafe one", async () => {
    const kept = await request(app).get("/health").set("x-request-id", "abc12345-from-proxy");
    expect(kept.headers["x-request-id"]).toBe("abc12345-from-proxy");

    const replaced = await request(app).get("/health").set("x-request-id", "<script>");
    expect(replaced.headers["x-request-id"]).not.toBe("<script>");
  });
});

describe("kiosk token", () => {
  it.each([
    ["no token", undefined],
    ["a wrong token", "w".repeat(40)],
    ["a token of the wrong length", "short"],
  ])("rejects %s with 401 and no details", async (_label, token) => {
    const req = request(app).get("/catalog/index");
    const res = token === undefined ? await req : await req.set("x-kiosk-token", token);
    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      error: {
        code: "unauthorized",
        message: "Unauthorized",
        request_id: res.headers["x-request-id"],
      },
    });
  });

  it("also guards unknown paths, so routes can't be discovered", async () => {
    const res = await request(app).get("/does-not-exist");
    expect(res.status).toBe(401);
  });

  it("lets a valid token through to a 404 for unknown paths", async () => {
    const res = await request(app).get("/does-not-exist").set("x-kiosk-token", TOKEN);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("not_found");
  });
});

describe("errors", () => {
  it("returns 400 with the field for an invalid query", async () => {
    const res = await request(app).get("/catalog/index?lang=fr").set("x-kiosk-token", TOKEN);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("invalid_request");
    expect(res.body.error.message).toMatch(/^lang:/);
  });

  it("hides internal details when the database fails", async () => {
    const res = await request(app).get("/catalog/index").set("x-kiosk-token", TOKEN);
    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      error: {
        code: "internal_error",
        message: "Something went wrong",
        request_id: res.headers["x-request-id"],
      },
    });
    expect(JSON.stringify(res.body)).not.toMatch(/stack|secret_internal_table|42P01/i);
  });
});

describe("CORS", () => {
  it("allows an origin on the allowlist", async () => {
    const res = await request(app).get("/health").set("Origin", "http://localhost:3000");
    expect(res.headers["access-control-allow-origin"]).toBe("http://localhost:3000");
  });

  it("does not allow other origins", async () => {
    const res = await request(app).get("/health").set("Origin", "https://evil.example");
    expect(res.headers["access-control-allow-origin"]).toBeUndefined();
  });
});

describe("request logging", () => {
  it("logs the request id but never the token, IP address or user agent", async () => {
    const lines: string[] = [];
    const sink = new Writable({
      write(chunk: Buffer, _encoding, done) {
        lines.push(chunk.toString());
        done();
      },
    });
    const logged = createApp({
      corsOrigins: [],
      kioskToken: TOKEN,
      recapBaseUrl: "http://localhost:3000/r",
      db: failingDb,
      logger: pino({ level: "info" }, sink),
    });

    const res = await request(logged)
      .get("/health")
      .set("x-kiosk-token", TOKEN)
      .set("User-Agent", "secret-agent/1.0");

    const output = lines.join("");
    expect(output).toContain(String(res.headers["x-request-id"]));
    expect(output).not.toContain(TOKEN);
    expect(output).not.toContain("secret-agent");
    expect(output).not.toMatch(/remoteAddress|127\.0\.0\.1|::1/);
  });

  it("never logs recap tokens or query strings", async () => {
    const lines: string[] = [];
    const sink = new Writable({
      write(chunk: Buffer, _encoding, done) {
        lines.push(chunk.toString());
        done();
      },
    });
    const logged = createApp({
      corsOrigins: [],
      kioskToken: TOKEN,
      recapBaseUrl: "http://localhost:3000/r",
      db: failingDb,
      logger: pino({ level: "info" }, sink),
    });
    const recapToken = "ab".repeat(16);

    await request(logged).get(`/recap/${recapToken}?lang=ar`);
    await request(logged).get("/products?q=my+private+search").set("x-kiosk-token", TOKEN);

    const output = lines.join("");
    expect(output).toContain("/recap/:token");
    expect(output).not.toContain(recapToken);
    expect(output).not.toContain("private");
  });
});

describe("hardening", () => {
  it("sets helmet's security headers", async () => {
    const res = await request(app).get("/health");
    expect(res.headers["strict-transport-security"]).toBeDefined();
    expect(res.headers["content-security-policy"]).toBeDefined();
    expect(res.headers["x-frame-options"]).toBe("SAMEORIGIN");
  });

  it("rejects JSON bodies over 50 kb with 413 and no stack trace", async () => {
    const res = await request(app)
      .post("/sessions")
      .set("x-kiosk-token", TOKEN)
      .set("content-type", "application/json")
      .send(JSON.stringify({ kioskId: "x".repeat(60 * 1024), language: "en" }));
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe("invalid_request");
    expect(JSON.stringify(res.body)).not.toMatch(/stack|at .*\.js/);
  });

  it("answers malformed JSON with 400 and no stack trace", async () => {
    const res = await request(app)
      .post("/sessions")
      .set("x-kiosk-token", TOKEN)
      .set("content-type", "application/json")
      .send("{not json");
    expect(res.status).toBe(400);
    expect(JSON.stringify(res.body)).not.toMatch(/stack|SyntaxError|at .*\.js/);
  });

  it("allows only the kiosk's methods and headers in CORS preflights", async () => {
    const res = await request(app)
      .options("/sessions")
      .set("Origin", "http://localhost:3000")
      .set("Access-Control-Request-Method", "POST");
    expect(res.headers["access-control-allow-methods"]).toBe("GET,POST,PATCH");
    expect(res.headers["access-control-allow-headers"]).toBe(
      "content-type,x-kiosk-token,x-request-id",
    );
  });

  it("rate limits kiosk routes but never the health check", async () => {
    const limited = createApp({
      corsOrigins: [],
      kioskToken: TOKEN,
      recapBaseUrl: "http://localhost:3000/r",
      db: failingDb,
      kioskRateLimitPerMinute: 2,
    });
    for (let i = 0; i < 2; i++) await request(limited).get("/nope").set("x-kiosk-token", TOKEN);
    expect((await request(limited).get("/nope").set("x-kiosk-token", TOKEN)).status).toBe(429);
    expect((await request(limited).get("/health")).status).toBe(200);
  });

  it("uses the client IP from the trusted proxy for rate limiting", async () => {
    const limited = createApp({
      corsOrigins: [],
      kioskToken: TOKEN,
      recapBaseUrl: "http://localhost:3000/r",
      db: failingDb,
      publicRateLimitPerMinute: 1,
    });
    const token = "ab".repeat(16);
    const from = (ip: string) => request(limited).get(`/recap/${token}`).set("X-Forwarded-For", ip);
    expect((await from("198.51.100.1")).status).not.toBe(429);
    expect((await from("198.51.100.1")).status).toBe(429);
    expect((await from("198.51.100.2")).status).not.toBe(429);
  });

  it("serves the OpenAPI spec without a token", async () => {
    const res = await request(app).get("/openapi.json");
    expect(res.status).toBe(200);
    expect(res.body.openapi).toBe("3.1.0");
  });
});
