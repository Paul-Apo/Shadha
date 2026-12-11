// Visit session endpoints against the local Supabase (`pnpm db:test`).
import { sessionResponseSchema } from "@shada/shared";
import request from "supertest";
import { afterAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { createApp } from "../app.js";
import { createDb } from "../db/client.js";

const env = z
  .object({ SUPABASE_URL: z.url(), SUPABASE_SERVICE_ROLE_KEY: z.string().min(1) })
  .parse(process.env);
const db = createDb(env);
const TOKEN = "k".repeat(40);
const app = createApp({
  corsOrigins: [],
  kioskToken: TOKEN,
  recapBaseUrl: "http://localhost:3000/r",
  db,
});

const created: string[] = [];

async function startSession(language: "en" | "ar" = "en"): Promise<string> {
  const res = await request(app)
    .post("/sessions")
    .set("x-kiosk-token", TOKEN)
    .send({ kioskId: "test-kiosk", language });
  expect(res.status).toBe(201);
  const { sessionId } = sessionResponseSchema.parse(res.body);
  created.push(sessionId);
  return sessionId;
}

afterAll(async () => {
  await db.from("sessions").delete().in("id", created);
});

describe("auth", () => {
  const id = "00000000-0000-4000-c000-000000000000";
  it.each([
    ["POST", "/sessions"],
    ["PATCH", `/sessions/${id}`],
    ["POST", `/sessions/${id}/end`],
  ])("%s %s needs the kiosk token", async (method, path) => {
    const res = await (method === "POST" ? request(app).post(path) : request(app).patch(path)).send(
      { kioskId: "test-kiosk", language: "en" },
    );
    expect(res.status).toBe(401);
  });
});

describe("POST /sessions", () => {
  it("creates a session and returns only its id and language", async () => {
    const res = await request(app)
      .post("/sessions")
      .set("x-kiosk-token", TOKEN)
      .send({ kioskId: "stall-1", language: "ar" });
    expect(res.status).toBe(201);
    expect(Object.keys(res.body).sort()).toEqual(["language", "sessionId"]);
    expect(res.body.language).toBe("ar");
    created.push(res.body.sessionId);

    const { data } = await db
      .from("sessions")
      .select("kiosk_id, language, recap_token, ended_at")
      .eq("id", res.body.sessionId)
      .single();
    expect(data?.kiosk_id).toBe("stall-1");
    expect(data?.recap_token).toMatch(/^[0-9a-f]{32}$/);
    expect(data?.ended_at).toBeNull();
    expect(JSON.stringify(res.body)).not.toContain(String(data?.recap_token));
  });

  it.each([
    ["no body", undefined],
    ["an unknown language", { kioskId: "stall-1", language: "fr" }],
    ["a missing kiosk id", { language: "en" }],
    ["an unsafe kiosk id", { kioskId: "stall 1; drop", language: "en" }],
  ])("rejects %s with 400", async (_label, body) => {
    const res = await request(app).post("/sessions").set("x-kiosk-token", TOKEN).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("invalid_request");
  });
});

describe("PATCH /sessions/:id", () => {
  it("switches the language", async () => {
    const id = await startSession("en");
    const res = await request(app)
      .patch(`/sessions/${id}`)
      .set("x-kiosk-token", TOKEN)
      .send({ language: "ar" });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ sessionId: id, language: "ar" });
  });

  it("rejects an invalid language", async () => {
    const id = await startSession();
    const res = await request(app)
      .patch(`/sessions/${id}`)
      .set("x-kiosk-token", TOKEN)
      .send({ language: "de" });
    expect(res.status).toBe(400);
  });

  it("returns 404 for an unknown or malformed id", async () => {
    for (const id of ["00000000-0000-4000-c000-000000000000", "nope"]) {
      const res = await request(app)
        .patch(`/sessions/${id}`)
        .set("x-kiosk-token", TOKEN)
        .send({ language: "ar" });
      expect(res.status, id).toBe(404);
    }
  });
});

describe("POST /sessions/:id/end", () => {
  it("ends the session", async () => {
    const id = await startSession();
    const res = await request(app).post(`/sessions/${id}/end`).set("x-kiosk-token", TOKEN);
    expect(res.status).toBe(204);

    const { data } = await db.from("sessions").select("ended_at").eq("id", id).single();
    expect(data?.ended_at).not.toBeNull();
  });
});

describe("writes to a finished visit", () => {
  it("rejects writes to an ended session with 409 session_ended", async () => {
    const id = await startSession();
    await request(app).post(`/sessions/${id}/end`).set("x-kiosk-token", TOKEN);

    const patch = await request(app)
      .patch(`/sessions/${id}`)
      .set("x-kiosk-token", TOKEN)
      .send({ language: "ar" });
    expect(patch.status).toBe(409);
    expect(patch.body.error.code).toBe("session_ended");

    const endAgain = await request(app).post(`/sessions/${id}/end`).set("x-kiosk-token", TOKEN);
    expect(endAgain.status).toBe(409);
  });

  it("treats a session idle for more than 5 minutes as ended", async () => {
    const sixMinutesAgo = new Date(Date.now() - 6 * 60 * 1000).toISOString();
    const { data, error } = await db
      .from("sessions")
      .insert({
        kiosk_id: "test-kiosk",
        started_at: sixMinutesAgo,
        last_active_at: sixMinutesAgo,
      })
      .select("id")
      .single();
    if (error) throw error;
    created.push(data.id);

    const res = await request(app)
      .patch(`/sessions/${data.id}`)
      .set("x-kiosk-token", TOKEN)
      .send({ language: "ar" });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe("session_ended");
  });

  it("keeps a session alive while it's being used", async () => {
    const fourMinutesAgo = new Date(Date.now() - 4 * 60 * 1000).toISOString();
    const { data, error } = await db
      .from("sessions")
      .insert({
        kiosk_id: "test-kiosk",
        started_at: fourMinutesAgo,
        last_active_at: fourMinutesAgo,
      })
      .select("id")
      .single();
    if (error) throw error;
    created.push(data.id);

    const res = await request(app)
      .patch(`/sessions/${data.id}`)
      .set("x-kiosk-token", TOKEN)
      .send({ language: "ar" });
    expect(res.status).toBe(200);

    const { data: after } = await db
      .from("sessions")
      .select("last_active_at")
      .eq("id", data.id)
      .single();
    expect(Date.parse(String(after?.last_active_at))).toBeGreaterThan(Date.parse(fourMinutesAgo));
  });
});
