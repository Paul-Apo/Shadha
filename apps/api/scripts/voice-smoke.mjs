// Live check of the voice setup: mints a short-lived session with the real settings
// and tools, then sends one text question over the Realtime API and prints the reply.
// Uses the OpenAI key from apps/api/.env (or the environment). Costs a fraction of a cent.
import { voiceSchema } from "../dist/env.js";
import { voiceTools } from "../dist/ai/tools.js";
import { voiceInstructions } from "../dist/ai/prompt.js";

try {
  process.loadEnvFile(new URL("../.env", import.meta.url));
} catch {
  // No .env file: rely on the environment.
}

const { OPENAI_API_KEY: key, OPENAI_REALTIME_MODEL: model } = process.env;
const { OPENAI_TRANSCRIPTION_MODEL: transcription } = process.env;
const voice = voiceSchema.parse(process.env.OPENAI_TTS_VOICE);
if (!key || !model || !transcription) {
  console.error("Set OPENAI_API_KEY, OPENAI_REALTIME_MODEL and OPENAI_TRANSCRIPTION_MODEL.");
  process.exit(1);
}

function fail(step, detail) {
  console.error(`FAIL ${step}: ${detail}`);
  process.exit(1);
}

const minted = await fetch("https://api.openai.com/v1/realtime/client_secrets", {
  method: "POST",
  headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
  body: JSON.stringify({
    expires_after: { anchor: "created_at", seconds: 60 },
    session: {
      type: "realtime",
      model,
      instructions: voiceInstructions("en", []),
      tools: voiceTools,
      max_output_tokens: 200,
      audio: {
        input: { transcription: { model: transcription }, turn_detection: null },
        output: { voice },
      },
    },
  }),
});
const body = await minted.json().catch(() => ({}));
if (!minted.ok) {
  fail("mint session", `${minted.status} ${body.error?.code ?? ""} ${body.error?.param ?? ""}`);
}
console.log(`PASS mint session (${model}, voice ${voice}, ${voiceTools.length} tools)`);

const socket = new WebSocket(
  `wss://api.openai.com/v1/realtime?model=${encodeURIComponent(model)}`,
  ["realtime", `openai-insecure-api-key.${body.value}`],
);
const timer = setTimeout(() => fail("round-trip", "no reply within 20 s"), 20_000);
let reply = "";

socket.addEventListener("error", () => fail("connect", "the Realtime socket failed to open"));
socket.addEventListener("open", () => {
  console.log("PASS connect");
  socket.send(
    JSON.stringify({
      type: "conversation.item.create",
      item: {
        type: "message",
        role: "user",
        content: [{ type: "input_text", text: "In one short sentence, what are you?" }],
      },
    }),
  );
  socket.send(
    JSON.stringify({ type: "response.create", response: { output_modalities: ["text"] } }),
  );
});
socket.addEventListener("message", (message) => {
  const event = JSON.parse(String(message.data));
  if (event.type === "error") fail("round-trip", event.error?.code ?? event.error?.type ?? "error");
  if (event.type === "response.output_text.delta") reply += event.delta;
  if (event.type === "response.done") {
    clearTimeout(timer);
    const { status, usage } = event.response ?? {};
    if (status !== "completed") fail("round-trip", `response ${status}`);
    console.log(`PASS round-trip: "${reply.trim()}"`);
    console.log(`tokens in ${usage?.input_tokens ?? "?"}, out ${usage?.output_tokens ?? "?"}`);
    socket.close();
    process.exit(0);
  }
});
