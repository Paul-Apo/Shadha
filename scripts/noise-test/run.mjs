// Souq noise test: how well does our transcription hear visitors in a noisy souq?
//
//   pnpm noise:test [output-dir]     (default: ../noise-results next to the repo)
//
// 1. Speaks 10 English and 10 Arabic visitor questions with OpenAI TTS.
// 2. Mixes each with synthetic souq noise made here (pink noise + crowd babble) at three
//    levels, plus a clean copy.
// 3. Transcribes every clip with the kiosk's transcription model and settings (language
//    and souq glossary prompt), and again without the glossary prompt for comparison.
// 4. Writes word accuracy per language and noise level to <output-dir>/<date>.md.
//
// All audio is written to <output-dir>/audio-<date>/, OUTSIDE the repository. One run is
// 20 TTS clips and 160 short transcriptions: a few US cents.
// The browser's own noise suppression isn't in this path, so these are worst-case numbers.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { RATE, babble, fromPcm16, mix, pinkNoise, random, toWav } from "./audio.mjs";
import { wordAccuracy } from "./wer.mjs";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
// The kiosk's glossary, from the built shared package (pnpm build builds it).
const { SOUQ_GLOSSARY, looksLikeGlossaryEcho } = await import(
  join(repo, "packages/shared/dist/glossary.js")
).catch(() => {
  console.error("Build the shared package first: pnpm --filter @shada/shared build");
  process.exit(1);
});
try {
  process.loadEnvFile(join(repo, "apps/api/.env"));
} catch {
  // No .env: rely on the environment.
}
const key = process.env.OPENAI_API_KEY;
const model = process.env.OPENAI_TRANSCRIPTION_MODEL;
if (!key || !model) {
  console.error("Set OPENAI_API_KEY and OPENAI_TRANSCRIPTION_MODEL (apps/api/.env).");
  process.exit(1);
}
const out = resolve(process.argv[2] ?? join(repo, "..", "noise-results"));
if (out === repo || out.startsWith(repo + "/")) {
  console.error("Write the results outside the repository.");
  process.exit(1);
}
const date = new Date().toISOString().slice(0, 10);
const audioDir = join(out, `audio-${date}`);
mkdirSync(audioDir, { recursive: true });

const QUESTIONS = {
  en: [
    "What is bakhoor?",
    "Do you have something for the home?",
    "How much is the perfume?",
    "I want a gift for my mother.",
    "What is the difference between oud and mukhammariyya?",
    "Is this made by hand?",
    "Where do I pay?",
    "Can I see the sadu weaving?",
    "Is the scent strong or light?",
    "Who made this?",
  ],
  ar: [
    "شو هو البخور؟",
    "عندكم دخون للبيت؟",
    "كم سعر العطر؟",
    "أبي هدية حق أمي",
    "شو الفرق بين العود والمخمرية؟",
    "هلا والله، شحالك؟",
    "في سدو مصنوع باليد؟",
    "وين أدفع؟",
    "عندكم شي من الظفرة؟",
    "ريحته قوية ولا خفيفة؟",
  ],
};

/** Noise levels as speech-to-noise ratios. Lower means louder noise. */
const LEVELS = [
  { name: "clean", snr: null },
  { name: "busy (SNR 15 dB)", snr: 15 },
  { name: "loud (SNR 5 dB)", snr: 5 },
  { name: "very loud (SNR 0 dB)", snr: 0 },
];
const VOICES = { en: ["marin", "ash"], ar: ["cedar", "coral"] };

async function openai(path, init) {
  for (let attempt = 1; ; attempt++) {
    let response;
    try {
      response = await fetch(`https://api.openai.com/v1/${path}`, {
        ...init,
        headers: { authorization: `Bearer ${key}`, ...init.headers },
      });
    } catch (error) {
      // Dropped connections happen on long runs; try again.
      if (attempt >= 4) throw error;
    }
    if (response?.ok) return response;
    if (response && (attempt >= 4 || (response.status !== 429 && response.status < 500)))
      throw new Error(`${path}: HTTP ${response.status}`);
    await new Promise((r) => setTimeout(r, 1500 * attempt));
  }
}

async function speak(text, voice) {
  const response = await openai("audio/speech", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ model: "gpt-4o-mini-tts", voice, input: text, response_format: "pcm" }),
  });
  return fromPcm16(Buffer.from(await response.arrayBuffer()));
}

/** The same settings the kiosk's voice session uses (apps/api/src/realtime/transcription.ts). */
async function transcribe(wav, language, withGlossary) {
  const form = new FormData();
  form.append("file", new Blob([wav], { type: "audio/wav" }), "clip.wav");
  form.append("model", model);
  if (language === "ar") form.append("language", "ar");
  if (withGlossary) form.append("prompt", SOUQ_GLOSSARY[language]);
  const response = await openai("audio/transcriptions", { method: "POST", body: form });
  return (await response.json()).text ?? "";
}

async function pool(items, size, work) {
  const results = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await work(items[index]);
      }
    }),
  );
  return results;
}

// 1. Speech.
console.log("Speaking 20 questions…");
const clips = await pool(
  Object.entries(QUESTIONS).flatMap(([language, list]) =>
    list.map((text, index) => ({ language, text, index, voice: VOICES[language][index % 2] })),
  ),
  4,
  async (clip) => ({ ...clip, speech: await speak(clip.text, clip.voice) }),
);

// 2. Noise: one long souq bed, pink noise plus babble from all 20 voices, mixed 1:2.
const rand = random(2026);
const longest = Math.max(...clips.map((c) => c.speech.length)) + RATE * 2;
const pink = pinkNoise(longest, rand);
const crowd = babble(
  longest,
  clips.map((c) => c.speech),
  rand,
);
const scale = (a) => Math.sqrt(a.reduce((s, x) => s + x * x, 0) / a.length);
const bed = Float32Array.from(pink, (p, i) => p / scale(pink) + (2 * crowd[i]) / scale(crowd));

// 3. Mix and transcribe.
const jobs = clips.flatMap((clip) =>
  LEVELS.flatMap((level) => {
    const audio = level.snr === null ? clip.speech : mix(clip.speech, bed, level.snr);
    const wav = toWav(audio);
    const file = `${clip.language}-${clip.index + 1}-${level.snr ?? "clean"}.wav`;
    writeFileSync(join(audioDir, file), wav);
    return [true, false].map((glossary) => ({ clip, level, wav, glossary }));
  }),
);
console.log(`Transcribing ${jobs.length} clips…`);
const results = await pool(jobs, 6, async (job) => {
  const heard = await transcribe(job.wav, job.clip.language, job.glossary);
  return {
    ...job,
    heard,
    accuracy: wordAccuracy(job.clip.text, heard),
    echo: looksLikeGlossaryEcho(heard),
  };
});

// 4. Report.
const pct = (n) => `${Math.round(n * 100)}%`;
const mean = (list) => list.reduce((s, r) => s + r.accuracy, 0) / list.length;
const pick = (language, level, glossary) =>
  results.filter(
    (r) => r.clip.language === language && r.level === level && r.glossary === glossary,
  );

const table = [
  "| Noise | English | Arabic | English, no glossary | Arabic, no glossary |",
  "| --- | --- | --- | --- | --- |",
];
for (const level of LEVELS) {
  table.push(
    `| ${level.name} | ${pct(mean(pick("en", level, true)))} | ${pct(mean(pick("ar", level, true)))} | ${pct(mean(pick("en", level, false)))} | ${pct(mean(pick("ar", level, false)))} |`,
  );
}
const echoes = results.filter((r) => r.echo);
const detail = results
  .filter((r) => r.glossary)
  .map(
    (r) =>
      `| ${r.clip.language} | ${r.level.snr ?? "clean"} | ${r.clip.text} | ${r.heard.replaceAll("|", "/").replaceAll("\n", " ")} | ${pct(r.accuracy)} |`,
  );

const report = `# Souq noise test, ${date}

Word accuracy (1 − word error rate) of \`${model}\` on 10 English and 10 Arabic visitor
questions spoken by OpenAI TTS, mixed with synthetic souq noise (pink noise plus crowd
babble). "Glossary" is the souq word prompt the kiosk sends; the last two columns run the
same clips without it. Arabic clips are transcribed with \`language: ar\`, as in an Arabic
visit. The browser's noise suppression isn't applied here, so real kiosk audio should do
somewhat better.

${table.join("\n")}

Transcripts that echoed the glossary prompt: ${echoes.length} of ${results.filter((r) => r.glossary).length} with the prompt.
${echoes.map((r) => `- ${r.clip.language} ${r.level.name}: "${r.heard}"`).join("\n")}

## Every clip (with the glossary)

| Lang | SNR | Said | Heard | Accuracy |
| --- | --- | --- | --- | --- |
${detail.join("\n")}

Audio: ${audioDir}
`;
writeFileSync(join(out, `${date}.md`), report);
console.log(table.join("\n"));
console.log(`Report: ${join(out, `${date}.md`)}`);
