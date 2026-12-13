import {
  performanceLine,
  shownPicks,
  clientVoiceTools,
  type TextChatRequest,
  type VoiceCall,
} from "@shada/shared";
import { z } from "zod";
import { listApprovedProducts } from "../db/repositories/index.js";
import type { Db } from "../db/client.js";
import { HttpError } from "../http/errors.js";
import { openAi, type VoiceConfig } from "./openai.js";
import { isClientTool, isServerTool, runServerTool, voiceTools } from "./tools.js";

const functionCall = z.object({
  type: z.literal("function_call"),
  call_id: z.string(),
  name: z.string(),
  arguments: z.string(),
});
const message = z.object({
  type: z.literal("message"),
  content: z.array(
    z.object({ type: z.string(), text: z.string().optional(), refusal: z.string().optional() }),
  ),
});
const counts = z.number().int().nonnegative();
const responseSchema = z.object({
  output: z.array(z.looseObject({ type: z.string() })),
  usage: z.object({ input_tokens: counts, output_tokens: counts }).nullish(),
});

export async function textChat(
  db: Db,
  config: VoiceConfig,
  request: TextChatRequest,
  instructions: string,
) {
  const { language, text, history } = request;
  const input: unknown[] = history.flatMap(({ heard, reply }) => [
    { role: "user", content: heard },
    { role: "assistant", content: reply },
  ]);
  input.push({ role: "user", content: text });
  const clientToolCalls: VoiceCall[] = [];
  let shown: ReturnType<typeof shownPicks> = null;
  const usage = { inputTokens: 0, outputTokens: 0 };
  const signal = AbortSignal.timeout(16_000);

  for (let round = 0; round <= 5; round++) {
    const last = round === 5;
    const response = await openAi(
      config,
      "responses",
      {
        model: config.textModel,
        instructions,
        input,
        store: false,
        max_output_tokens: 600,
        tools: voiceTools.map((tool) => ({ ...tool, strict: false })),
        tool_choice: last ? "none" : "auto",
        parallel_tool_calls: false,
      },
      responseSchema,
      signal,
    );
    usage.inputTokens += response.usage?.input_tokens ?? 0;
    usage.outputTokens += response.usage?.output_tokens ?? 0;
    const calls = response.output.flatMap((item) => {
      const call = functionCall.safeParse(item);
      return call.success ? [call.data] : [];
    });
    if (!calls.length) {
      const reply = response.output
        .flatMap((item) => {
          const result = message.safeParse(item);
          return result.success
            ? result.data.content.map((part) => part.text ?? part.refusal ?? "")
            : [];
        })
        .join(" ")
        .trim();
      if (
        reply &&
        shown &&
        shown.length >= 2 &&
        shown.some((p) => !reply.toLowerCase().includes(p.name.toLowerCase()))
      ) {
        const ar = language === "ar";
        const strengths = { soft: "ناعم", medium: "متوسط", strong: "قوي" };
        const details = shown.map((p) =>
          [
            p.name,
            p.strength && (ar ? strengths[p.strength] : p.strength),
            p.price_aed + (ar ? " درهم" : " AED"),
          ]
            .filter(Boolean)
            .join(" · "),
        );
        return {
          reply: new Intl.ListFormat(language).format(details) + ".",
          clientToolCalls,
          usage,
        };
      }
      // Keep any useful answer but drop a trailing request for more background.
      // Direct shopping actions (e.g. offering to add the item) are still allowed.
      if (reply && history.length && !shown) {
        const closing = reply.match(
          /(?:^|[.!?؟]\s+)([^.!?؟]*(?:tell me more|tell me a (?:bit|little) more|what else do you|share more|احكي لي أكثر|قول لي أكثر|خبرني أكثر)[^.!?؟]*[.!?؟]?)$/iu,
        );
        if (closing?.[1]) {
          const answer = reply.slice(0, -closing[1].length).trim();
          return {
            reply:
              answer ||
              (language === "ar"
                ? "خذوا راحتكم في تصفّح المنتجات."
                : "Take your time browsing the stall."),
            clientToolCalls,
            usage,
          };
        }
      }
      if (reply) return { reply, clientToolCalls, usage };
      break;
    }
    if (last) break;
    input.push(...response.output);
    for (const call of calls) {
      let result: unknown = { error: "Invalid tool arguments. Use the documented schema." };
      try {
        const args: unknown = JSON.parse(call.arguments);
        if (isServerTool(call.name)) {
          result = await runServerTool(db, language, call.name, args);
        } else if (isClientTool(call.name)) {
          const parsed = clientVoiceTools[call.name].safeParse(args);
          if (parsed.success) {
            const view = call.name === "show" ? clientVoiceTools.show.parse(parsed.data) : null;
            if (view?.view === "picks") {
              shown = shownPicks(view.ids, await listApprovedProducts(db, language));
              result = shown
                ? { queued: true, shown }
                : { error: "Use exact available product IDs from the catalog." };
            } else result = { queued: true };
            if (view?.view !== "picks" || shown)
              clientToolCalls.push({ name: call.name, arguments: parsed.data });
          }
        } else {
          result = { error: "Unknown tool." };
        }
      } catch (error) {
        if (!(error instanceof SyntaxError || error instanceof z.ZodError)) throw error;
      }
      input.push({
        type: "function_call_output",
        call_id: call.call_id,
        output: JSON.stringify(result),
      });
    }
    const line = performanceLine(text, language);
    if (line && clientToolCalls[0]?.name === "express")
      return { reply: line, clientToolCalls, usage };
  }

  throw new HttpError(502, "voice_no_reply", "The guide could not complete that reply.");
}
