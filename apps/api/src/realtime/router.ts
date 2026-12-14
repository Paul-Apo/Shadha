import {
  DISCOVERY_COMPLETE,
  FACE_TOOL,
  MAX_FOLLOW_UPS,
  clearMatch,
  quietReply,
  catalogAnswer,
  privateRecipeReply,
  startTour,
  budgetReply,
  budgetRequest,
  pairingReply,
  pairingRequest,
  realtimeRequestSchema,
  textChatRequestSchema,
  voiceToolRequestSchema,
  voiceUsageSchema,
} from "@shada/shared";
import { Router } from "express";
import { z } from "zod";
import { openAi, type VoiceConfig } from "../ai/openai.js";
import { voiceInstructions } from "../ai/prompt.js";
import { textChat } from "../ai/text.js";
import { runServerTool, voiceTools } from "../ai/tools.js";
import { SESSION_INACTIVITY_LIMIT_MS } from "../config.js";
import type { Db } from "../db/client.js";
import { getMaker, listApprovedProducts, writeToActiveSession } from "../db/repositories/index.js";
import { HttpError, notFound, sessionEnded } from "../http/errors.js";
import { checkVoiceHealth, type VoiceHealth } from "./health.js";
import { transcriptionSettings } from "./transcription.js";

const secretSchema = z.object({
  value: z.string().min(1),
  expires_at: z.number().int().positive(),
});

export function voiceRouter(db: Db, config?: VoiceConfig): Router {
  const router = Router();

  async function instructions(
    language: "en" | "ar",
    products: Awaited<ReturnType<typeof listApprovedProducts>>,
    welcomeIndex?: number,
  ) {
    const makers = await Promise.all(
      [...new Set(products.map((p) => p.maker_id))].map((id) => getMaker(db, id, language)),
    );
    return voiceInstructions(
      language,
      products,
      makers.flatMap((m) =>
        m ? [{ id: m.id, display_name: m.display_name, story: m.story }] : [],
      ),
      config?.personaGender,
      welcomeIndex,
    );
  }
  async function touch(sessionId: string) {
    const visit = await writeToActiveSession(db, sessionId, {}, SESSION_INACTIVITY_LIMIT_MS);
    if (visit.status === "not_found") throw notFound("Session not found");
    if (visit.status === "ended") throw sessionEnded();
  }

  // OpenAI is asked at most once a minute, however often the page is reloaded.
  let health: { at: number; result: Promise<VoiceHealth> } | undefined;
  router.get("/realtime/health", async (_req, res) => {
    if (!health || Date.now() - health.at > 60_000) {
      health = { at: Date.now(), result: checkVoiceHealth(config) };
    }
    res.set("Cache-Control", "no-store").json(await health.result);
  });

  // Refresh the localized catalog and voice rules on the same call without issuing a new secret.
  router.post("/realtime/language", async (req, res) => {
    if (!config?.enabled) throw new HttpError(503, "voice_disabled", "Voice is off.");
    const { sessionId, language, welcomeIndex } = realtimeRequestSchema.parse(req.body);
    await touch(sessionId);
    res.set("Cache-Control", "no-store").json({
      instructions: await instructions(
        language,
        await listApprovedProducts(db, language),
        welcomeIndex,
      ),
      transcription: transcriptionSettings(language, config.transcriptionModel),
    });
  });

  router.post("/realtime/session", async (req, res) => {
    res.set("Cache-Control", "no-store");
    if (!config?.enabled)
      throw new HttpError(503, "voice_disabled", "Voice is off. Use text chat.");
    const { sessionId, language, mode, welcomeIndex } = realtimeRequestSchema.parse(req.body);
    await touch(sessionId);

    const secret = await openAi(
      config,
      "realtime/client_secrets",
      {
        expires_after: { anchor: "created_at", seconds: 30 },
        session: {
          type: "realtime",
          model: config.realtimeModel,
          instructions: await instructions(
            language,
            await listApprovedProducts(db, language),
            welcomeIndex,
          ),
          tools: voiceTools.map((tool) =>
            tool.name === "express" ? { ...tool, name: FACE_TOOL } : tool,
          ),
          max_output_tokens: 600,
          audio: {
            input: {
              transcription: transcriptionSettings(language, config.transcriptionModel),
              noise_reduction: { type: "near_field" },
              turn_detection:
                mode === "quiet"
                  ? { type: "server_vad", create_response: false, interrupt_response: false }
                  : null,
            },
            output: { voice: config.voice },
          },
        },
      },
      secretSchema,
      AbortSignal.timeout(7000),
    );
    if (secret.value === config.apiKey) {
      throw new HttpError(502, "voice_upstream", "The guide is temporarily unavailable.");
    }
    req.log?.info({ sessionId, channel: "realtime", sessions: 1 }, "voice usage");
    res.json({ value: secret.value, expiresAt: secret.expires_at, maxSeconds: config.maxSeconds });
  });

  router.post("/realtime/usage", async (req, res) => {
    const { sessionId, inputTokens, outputTokens } = voiceUsageSchema.parse(req.body);
    await touch(sessionId);
    req.log?.info({ sessionId, inputTokens, outputTokens, channel: "realtime" }, "voice usage");
    res.status(204).end();
  });

  router.post("/tools/:name", async (req, res) => {
    const { sessionId, language, arguments: args } = voiceToolRequestSchema.parse(req.body);
    await touch(sessionId);
    res.json(await runServerTool(db, language, req.params.name, args));
  });

  router.post("/chat/text", async (req, res) => {
    if (!config) throw new HttpError(503, "text_unavailable", "Text chat is unavailable.");
    const request = textChatRequestSchema.parse(req.body);
    await touch(request.sessionId);

    const products = await listApprovedProducts(db, request.language);
    const direct =
      quietReply(request.text, request.language) ??
      privateRecipeReply(request.text, request.language) ??
      catalogAnswer(request.text, request.language, products);
    if (direct) {
      res.set("Cache-Control", "no-store").json({ reply: direct, clientToolCalls: [] });
      return;
    }
    if (pairingRequest(request.text)) {
      const reply = pairingReply(
        request.text,
        request.language,
        products,
        !!request.pairingDiscussed || request.history.some((t) => pairingRequest(t.heard)),
      );
      res.set("Cache-Control", "no-store").json({ reply, clientToolCalls: [] });
      return;
    }
    // Follow-ups need the preferences from the earlier exchange.
    if (!request.history.length) {
      const budget = budgetRequest(request.text);
      const offer = budget
        ? budgetReply(budget, request.language, products)
        : clearMatch(request.text, request.language, products);
      if (offer) {
        res.set("Cache-Control", "no-store").json({
          reply: offer.reply,
          clientToolCalls: [{ name: "express", arguments: { emotion: "excited" } }, offer.show],
        });
        return;
      }
    }
    const tour = startTour(request.text, request.language, products);
    if (tour) {
      res
        .set("Cache-Control", "no-store")
        .json({ reply: tour.reply, clientToolCalls: [tour.show] });
      return;
    }
    const { usage, ...reply } = await textChat(
      db,
      config,
      request,
      (await instructions(request.language, products, request.welcomeIndex)) +
        (request.history.length >= MAX_FOLLOW_UPS ? "\n" + DISCOVERY_COMPLETE : ""),
    );
    req.log?.info({ sessionId: request.sessionId, channel: "text", ...usage }, "voice usage");
    res.set("Cache-Control", "no-store").json(reply);
  });

  return router;
}
