// Generates the same three Arabic camel lines in every OpenAI Realtime voice, so the team
// can listen and pick one for OPENAI_TTS_VOICE. Audio is written OUTSIDE the repository.
//
//   pnpm voice:samples [output-dir]      (default: ../voice-samples next to the repo)
//
// Uses OPENAI_API_KEY from apps/api/.env or the environment. About 30 short clips, a few cents.
// The clips come from OpenAI's speech endpoint with the same voice names the Realtime API
// uses; the live voice sounds close to these but not identical.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
try {
  process.loadEnvFile(join(repo, "apps/api/.env"));
} catch {
  // No .env: rely on the environment.
}
const key = process.env.OPENAI_API_KEY;
if (!key) {
  console.error("Set OPENAI_API_KEY.");
  process.exit(1);
}

const out = resolve(process.argv[2] ?? join(repo, "..", "voice-samples"));
if (out.startsWith(repo + "/") || out === repo) {
  console.error("Write the samples outside the repository.");
  process.exit(1);
}

/** Voices the Realtime API accepts for a session. */
const VOICES = [
  "alloy",
  "ash",
  "ballad",
  "coral",
  "echo",
  "sage",
  "shimmer",
  "verse",
  "marin",
  "cedar",
];

const LINES = [
  "هلا والله! حياك الله في سوق الظفرة. أنا شذى، دليلك الذكي في هالركن.",
  "هذا بخور تجريبي، ريحته قوية وتناسب البيت، وسعره ستين درهم.",
  "تبي تشوف شي ثاني، ولا نروح للطاولة وتدفع عند الصانعة؟",
];

const STYLE =
  "A warm, friendly camel guide at an Emirati heritage souq. Speak natural Gulf Arabic, unhurried and welcoming.";

mkdirSync(out, { recursive: true });
let made = 0;
for (const voice of VOICES) {
  for (const [index, input] of LINES.entries()) {
    const response = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        model: "gpt-4o-mini-tts",
        voice,
        input,
        instructions: STYLE,
        response_format: "mp3",
      }),
    });
    if (!response.ok) {
      console.error(`FAIL ${voice} line ${index + 1}: HTTP ${response.status}`);
      continue;
    }
    writeFileSync(
      join(out, `${voice}-${index + 1}.mp3`),
      Buffer.from(await response.arrayBuffer()),
    );
    made += 1;
  }
  console.log(`${voice}: done`);
}

const list = VOICES.map(
  (v) => `| ${v} | ${LINES.map((_, i) => `[${i + 1}](${v}-${i + 1}.mp3)`).join(" · ")} |`,
).join("\n");
writeFileSync(
  join(out, "README.md"),
  `# Shada voice samples\n\nThe same three lines in each Realtime voice. Pick one and set it as OPENAI_TTS_VOICE in the API's env.\n\n${LINES.map((l, i) => `${i + 1}. ${l}`).join("\n")}\n\n| Voice | Lines |\n| --- | --- |\n${list}\n`,
);
console.log(`${made} clips in ${out}`);
