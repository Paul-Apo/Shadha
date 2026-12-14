import type { Db } from "../db/client.js";
import { createApp } from "../app.js";
import type { VoiceConfig } from "../ai/openai.js";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("../db/repositories/index.js", () => ({
  writeToActiveSession: vi.fn(async () => ({ status: "ok" })),
  listApprovedProducts: vi.fn(async () => []),
  getApprovedProduct: vi.fn(async () => null),
  getMaker: vi.fn(),
  getPublicContacts: vi.fn(),
  listApprovedFaq: vi.fn(),
}));

const token = "test-kiosk-token".repeat(3);
const visit = { sessionId: "0b038839-d913-441f-a1f4-0836de0854a1", language: "en" };

function fixture(enabled = true) {
  const fetch = vi.fn<NonNullable<VoiceConfig["fetch"]>>();
  const voice = {
    apiKey: "test-project-key",
    realtimeModel: "test-realtime",
    textModel: "test-text",
    transcriptionModel: "test-transcription",
    voice: "test-voice",
    enabled,
    maxSeconds: 300,
    fetch,
  };
  const app = createApp({
    corsOrigins: [],
    kioskToken: token,
    db: {} as Db,
    recapBaseUrl: "http://localhost/r",
    voice,
  });
  return {
    fetch,
    app,
    post: (path: string) => request(app).post(path).set("x-kiosk-token", token),
  };
}

describe("voice endpoints", () => {
  beforeEach(() => vi.clearAllMocks());

  it("requires the kiosk token and disables minting without calling OpenAI", async () => {
    const { app, fetch, post } = fixture(false);
    expect((await request(app).post("/realtime/session").send(visit)).status).toBe(401);
    expect((await post("/realtime/session").send({ ...visit, mode: "quiet" })).status).toBe(503);
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    ["en", "Speak only in plain English"],
    ["ar", "Speak only in simple Gulf Arabic"],
  ])("keeps spoken product descriptions in the selected language %s", async (language, rule) => {
    const { fetch, post } = fixture();
    fetch.mockResolvedValue(Response.json({ value: "temporary-secret", expires_at: 123 }));
    const reply = await post("/realtime/session").send({
      ...visit,
      language,
      mode: "push_to_talk",
    });
    expect(reply.status).toBe(200);
    expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toMatchObject({
      session: { instructions: expect.stringContaining(rule) },
    });
  });

  it("refreshes language and catalog on the same session without minting a new secret", async () => {
    const { fetch, post } = fixture();
    const res = await post("/realtime/language").send({
      ...visit,
      language: "ar",
      mode: "push_to_talk",
    });
    expect(res.status).toBe(200);
    expect(res.body.instructions).toContain("Speak only in simple Gulf Arabic");
    expect(res.body.transcription.model).toBe("test-transcription");
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each(["quiet", "push_to_talk"])(
    "mints a scoped secret for %s without exposing the project key",
    async (mode) => {
      const { fetch, post } = fixture();
      fetch.mockResolvedValue(
        Response.json({ value: "temporary-secret", expires_at: 123, apiKey: "test-project-key" }),
      );
      const reply = await post("/realtime/session").send({ ...visit, mode });
      expect(reply.status).toBe(200);
      expect(reply.body).toEqual({ value: "temporary-secret", expiresAt: 123, maxSeconds: 300 });
      expect(fetch.mock.calls[0]?.[0]).toBe("https://api.openai.com/v1/realtime/client_secrets");
      const body = String(fetch.mock.calls[0]?.[1]?.body);
      expect(body).not.toMatch(/\bexpress\b/i);
      expect(body).toContain("set_facial_emotion");
      expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toMatchObject({
        session: {
          model: "test-realtime",
          instructions: expect.stringContaining("Story first, product second"),
          audio: {
            input: {
              transcription: { model: "test-transcription" },
              turn_detection: mode === "quiet" ? { type: "server_vad" } : null,
            },
            output: { voice: "test-voice" },
          },
        },
      });
    },
  );

  it("keeps the visitor’s story when a follow-up asks for a budget pick", async () => {
    const { post, fetch } = fixture();
    const heard = "I love hosting friends after a night of stargazing.";
    const reply = "What makes those evenings special?";
    const text = "Show me a gift under AED 100.";
    fetch.mockResolvedValueOnce(
      Response.json({
        output: [
          {
            type: "message",
            content: [{ type: "output_text", text: "What scents do you like when friends visit?" }],
          },
        ],
      }),
    );
    await post("/chat/text")
      .send({ ...visit, text, history: [{ heard, reply }] })
      .expect(200);
    expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body)).instructions).not.toContain(
      "Discovery is over",
    );
    expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body)).input).toEqual([
      { role: "user", content: heard },
      { role: "assistant", content: reply },
      { role: "user", content: text },
    ]);
  });

  it.each([0, 1, 2, 3])(
    "ends discovery after three follow-ups with %i previous answers",
    async (count) => {
      const { post, fetch } = fixture();
      const history = [
        { heard: "I love weekend dinners.", reply: "What makes them special?" },
        { heard: "Hosting friends.", reply: "What do you like to set out for them?" },
        { heard: "Incense.", reply: "Do you prefer a bold or gentle scent?" },
      ].slice(0, count);
      fetch.mockResolvedValueOnce(
        Response.json({
          output: [{ type: "message", content: [{ type: "output_text", text: "Thanks!" }] }],
        }),
      );
      await post("/chat/text")
        .send({ ...visit, text: "Something warm.", history })
        .expect(200);
      const { instructions } = JSON.parse(String(fetch.mock.calls[0]?.[1]?.body));
      expect(instructions).toContain("limit of 3 follow-up questions");
      expect(instructions.includes("Discovery is over")).toBe(count === 3);
    },
  );

  it("stops probing when the visitor is unsure without requesting a model response", async () => {
    const { post, fetch } = fixture();
    const res = await post("/chat/text")
      .send({ ...visit, text: "I don’t know." })
      .expect(200);
    expect(res.body.clientToolCalls).toEqual([]);
    expect(res.body.reply).not.toContain("?");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("drops a repeated request for more background while keeping the useful reply", async () => {
    const { post, fetch } = fixture();
    fetch.mockResolvedValueOnce(
      Response.json({
        output: [
          {
            type: "message",
            content: [
              {
                type: "output_text",
                text: "That sounds like a lovely evening. Can you tell me more?",
              },
            ],
          },
        ],
      }),
    );
    const res = await post("/chat/text")
      .send({
        ...visit,
        text: "Watching the stars.",
        history: [{ heard: "Camping.", reply: "What do you enjoy most?" }],
      })
      .expect(200);
    expect(res.body.reply).toBe("That sounds like a lovely evening.");
  });

  it("rejects client tools and invalid server arguments", async () => {
    const { post } = fixture();
    expect((await post("/tools/checkout").send({ ...visit, arguments: {} })).status).toBe(400);
    expect(
      (await post("/tools/get_product").send({ ...visit, arguments: { id: "bad" } })).status,
    ).toBe(400);
  });

  it("finishes an emotion turn after the first expression and skips the sales pitch", async () => {
    const { fetch, post } = fixture();
    fetch.mockResolvedValueOnce(
      Response.json({
        output: [
          {
            type: "function_call",
            call_id: "face",
            name: "express",
            arguments: JSON.stringify({ emotion: "happy" }),
          },
        ],
      }),
    );
    const res = await post("/chat/text")
      .send({ ...visit, text: "Can you be happy?" })
      .expect(200);
    expect(res.body).toEqual({
      reply: "Haha, like this!",
      clientToolCalls: [{ name: "express", arguments: { emotion: "happy" } }],
    });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("runs server calls in text mode and returns validated client calls", async () => {
    const { fetch, post } = fixture(false);
    fetch
      .mockResolvedValueOnce(
        Response.json({
          output: [
            { type: "function_call", call_id: "search", name: "search_products", arguments: "{}" },
          ],
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          output: [
            { type: "function_call", call_id: "show", name: "show", arguments: '{"view":"grid"}' },
          ],
        }),
      )
      .mockResolvedValueOnce(
        Response.json({
          output: [
            {
              type: "message",
              content: [{ type: "output_text", text: "Here’s the full stall. Take your time!" }],
            },
          ],
        }),
      );
    const reply = await post("/chat/text").send({ ...visit, text: "Show me the catalog" });
    expect(reply.status).toBe(200);
    expect(reply.body).toEqual({
      reply: "Here’s the full stall. Take your time!",
      clientToolCalls: [{ name: "show", arguments: { view: "grid" } }],
    });
    expect(JSON.parse(String(fetch.mock.calls[1]?.[1]?.body))).toMatchObject({
      model: "test-text",
      instructions: expect.stringContaining("Story first, product second"),
      store: false,
      input: expect.arrayContaining([
        { type: "function_call_output", call_id: "search", output: "[]" },
      ]),
    });
  });
});
