// Generate bilingual speech previews outside the repository with pnpm voice:samples.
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
const model = process.env.OPENAI_TTS_MODEL?.trim();
if (!key || !model) {
  console.error("Set OPENAI_API_KEY and OPENAI_TTS_MODEL.");
  process.exit(1);
}

const out = resolve(process.argv[2] ?? join(repo, "..", "voice-samples", "energetic"));
if (out.startsWith(repo + "/") || out === repo) {
  console.error("Write the samples outside the repository.");
  process.exit(1);
}

// Speech also offers three preview-only voices.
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
  "nova",
  "onyx",
  "fable",
];

const LINES = [
  "Hala wallah! Welcome to our perfume stall at Al Dhafra.",
  "Haha, like this? Look at that smile!",
  "A soft scent or a bold one? Let's find your favourite!",
  "هلا والله! حيّاكم في ركن العطور في الظفرة.",
  "هاها، جذي؟ شوفوا هالابتسامة!",
  "ريحة ناعمة ولا قوية؟ خلّونا نختار العطر الأحلى!",
];
const STYLE =
  "Play a warm, energetic camel host. Smile as you speak, vary pitch and pace, and give the playful beats a little bounce. Use natural Emirati Gulf Arabic for Arabic.";
mkdirSync(out, { recursive: true });
let made = 0;
for (const voice of VOICES) {
  for (const [index, input] of LINES.entries()) {
    const response = await fetch("https://api.openai.com/v1/audio/speech", {
      method: "POST",
      headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({
        model,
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
  `# Shada voice samples\n\nAI-generated speech previews. Lines 1–3 in English and 4–6 in Arabic. Realtime can sound different. Set OPENAI_TTS_VOICE in the API environment. Nova, onyx and fable are speech previews only.\n\n${LINES.map((l, i) => `${i + 1}. ${l}`).join("\n")}\n\n| Voice | Lines |\n| --- | --- |\n${list}\n`,
);
console.log(`${made} clips in ${out}`);
