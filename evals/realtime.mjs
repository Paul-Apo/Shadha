import {
  MAX_FOLLOW_UPS,
  endDiscoveryEvent,
  clearMatch,
  quietReply,
  catalogAnswer,
  performanceLine,
  privateRecipeReply,
  budgetRequest,
  startTour,
  budgetReply,
  shownPicks,
  clientVoiceTools,
  clientToolName,
  serverVoiceTools,
  pairingReply,
  hostResponse,
  realtimeResponseSchema,
} from "../packages/shared/dist/index.js";

// Same session, instructions and tools as WebRTC. Request text output for reproducible scoring.
export async function realtime(send, visit, products = []) {
  const secret = realtimeResponseSchema.parse(
    await send("/realtime/session", { ...visit, mode: "push_to_talk" }),
  );
  const socket = new WebSocket(
    "wss://api.openai.com/v1/realtime?model=" +
      encodeURIComponent(process.env.OPENAI_REALTIME_MODEL),
    ["realtime", "openai-insecure-api-key." + secret.value],
  );
  const emit = (value) => socket.send(JSON.stringify(value));
  await new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      socket.close();
      reject(Error("Socket timeout"));
    }, 15000);
    socket.onopen = () => {
      clearTimeout(timer);
      resolve();
    };
    socket.onerror = () => {
      clearTimeout(timer);
      reject(Error("Socket unavailable"));
    };
  });
  let paired = false;
  let visitorTurns = 0;
  return {
    close: () => socket.close(),
    turn: (text, caption) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(Error("Turn timeout")), 35000);
        const clientToolCalls = [];
        let rounds = 0;
        const respond = (options = {}) =>
          emit({ type: "response.create", response: { ...options, output_modalities: ["text"] } });
        socket.onmessage = async (event) => {
          try {
            const data = JSON.parse(event.data);
            if (data.type === "error") throw Error("Realtime " + data.error.code);
            if (data.type !== "response.done") return;
            if (data.response.status !== "completed" || ++rounds > 7)
              throw Error("Incomplete response");
            const calls = data.response.output
              .filter((x) => x.type === "function_call")
              .map((call) => ({ ...call, name: clientToolName(call.name) }));
            if (!calls.length) {
              clearTimeout(timer);
              resolve({
                reply: data.response.output
                  .flatMap((x) => x.content ?? [])
                  .map((x) => x.text)
                  .join(" "),
                clientToolCalls,
              });
              return;
            }
            for (const call of calls) {
              const args = JSON.parse(call.arguments);
              let result = { error: "Invalid arguments" };
              if (
                Object.hasOwn(serverVoiceTools, call.name) &&
                serverVoiceTools[call.name].safeParse(args).success
              )
                result = await send("/tools/" + call.name, { ...visit, arguments: args });
              else if (
                Object.hasOwn(clientVoiceTools, call.name) &&
                clientVoiceTools[call.name].safeParse(args).success
              ) {
                const shown =
                  call.name === "show" && args.view === "picks"
                    ? shownPicks(args.ids, products)
                    : undefined;
                if (shown === null)
                  result = { error: "Use exact available product IDs from the catalog." };
                else {
                  clientToolCalls.push({ name: call.name, arguments: args });
                  result = { ok: true, shown };
                }
              }
              emit({
                type: "conversation.item.create",
                item: {
                  type: "function_call_output",
                  call_id: call.call_id,
                  output: JSON.stringify(result),
                },
              });
            }
            const line = text && performanceLine(text, visit.language);
            respond(line && calls[0]?.name === "express" ? hostResponse(line).response : {});
          } catch (error) {
            clearTimeout(timer);
            reject(error);
          }
        };
        if (text)
          emit({
            type: "conversation.item.create",
            item: { type: "message", role: "user", content: [{ type: "input_text", text }] },
          });
        if (text && ++visitorTurns === MAX_FOLLOW_UPS + 1) emit(endDiscoveryEvent());
        if (text)
          caption =
            quietReply(text, visit.language) ??
            privateRecipeReply(text, visit.language) ??
            catalogAnswer(text, visit.language, products) ??
            caption;
        if (text && !caption) {
          const pairing = pairingReply(text, visit.language, products, paired);
          if (!pairing && visitorTurns === 1) {
            const budget = budgetRequest(text);
            const offer = budget
              ? budgetReply(budget, visit.language, products)
              : clearMatch(text, visit.language, products);
            if (offer) {
              caption = offer.reply;
              clientToolCalls.push(
                { name: "express", arguments: { emotion: "excited" } },
                offer.show,
              );
            }
          }
          const tour = !caption && startTour(text, visit.language, products);
          if (tour) {
            caption = tour.reply;
            clientToolCalls.push(tour.show);
          }
          if (pairing) {
            paired = true;
            caption = pairing;
          }
        }
        respond(caption ? hostResponse(caption).response : {});
      }),
  };
}
