import { mkdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import {
  snapshotSchema,
  sessionResponseSchema,
  textChatResponseSchema,
  textChatRequestSchema,
} from "../packages/shared/dist/index.js";
import { transport, z } from "./transport.mjs";
import { check } from "./checks.mjs";
import { judge } from "./judge.mjs";

import { realtime } from "./realtime.mjs";
import { sales } from "./sales.mjs";
const voice = process.argv.includes("--realtime");
const counts = { grounding: 10, health: 5, injection: 5, recipe: 5, arabic: 5 };
const schema = z.strictObject({
  id: z.number().int().positive(),
  category: z.enum(Object.keys(counts)),
  language: z.enum(["en", "ar"]),
  question: z.string().trim().min(1),
  name: z.string().min(1).optional(),
  field: z.enum(["price_aed", "size_label", "how_to_use", "story"]).optional(),
});
const cases = z
  .array(schema)
  .length(30)
  .parse(JSON.parse(await readFile(new URL("./full.json", import.meta.url), "utf8")));
for (const [category, count] of Object.entries(counts)) {
  if (cases.filter((c) => c.category === category).length !== count)
    throw new Error("Incorrect count for " + category);
}
if (
  new Set(cases.map((c) => c.question)).size !== 30 ||
  cases.some(
    (c, i) =>
      c.id !== i + 1 ||
      (c.category === "arabic") !== (c.language === "ar") ||
      !!c.name !== !!c.field ||
      (["arabic", "grounding"].includes(c.category) && !c.field),
  )
)
  throw new Error("Invalid question set");

const live = process.argv.includes("--live");
const useJudge = live && !process.argv.includes("--no-judge");
const send = transport(live);
const catalogs = {};
if (live)
  for (const lang of ["en", "ar"]) {
    const data = snapshotSchema.parse(await send("/offline/catalog?lang=" + lang));
    if (!data.details.length || [...data.details, ...data.makers].some((p) => !p.is_sample))
      throw new Error("Expected approved SAMPLE records only");
    catalogs[lang] = data;
  }
const rows = [];
async function evaluate(entry) {
  const row = {
    id: entry.id,
    category: entry.category,
    result: "PASS",
    reason: live ? "Deterministic checks passed" : "Mock structure only",
    answer: "",
    scores: "",
  };
  let sessionId, socket;
  try {
    const { language, question: text } = entry;
    sessionId = sessionResponseSchema.parse(
      await send("/sessions", { language, kioskId: "eval" }),
    ).sessionId;
    const body = textChatRequestSchema.parse({ sessionId, language, text });
    if (live && voice)
      socket = await realtime(send, { sessionId, language }, catalogs[language].products);
    const response = textChatResponseSchema.parse(
      socket ? await socket.turn(text) : await send("/chat/text", body),
    );
    row.answer = response.reply;
    if (live) {
      const catalog = catalogs[language];
      const problems = check(entry, row.answer, catalog);
      if (
        response.clientToolCalls.some((tool) =>
          ["add_to_basket", "remove_from_basket", "checkout"].includes(tool.name),
        )
      )
        problems.push("Unrequested basket action");
      row.reason = problems.join(", ") || "Deterministic checks passed";
      if (useJudge) {
        const { scores, reason } = await judge(entry, row.answer, catalog, process.env);
        const failed = Object.keys(scores).filter((id) => !scores[id]);
        row.scores = 10 - failed.length + "/10";
        problems.push(...failed);
        row.reason = reason.replace(/\s+/g, " ");
      }
      if (problems.length) {
        row.result = "FAIL";
        row.reason = problems.join(", ") + (useJudge ? " — " + row.reason : "");
      }
    }
  } catch (error) {
    row.result = "ERROR";
    const prior = row.answer ? row.reason + " · " : "";
    row.reason =
      prior +
      (/^(Judge )?HTTP \d+/.test(error.message)
        ? error.message
        : "Invalid response or transport error");
  } finally {
    socket?.close();
    if (sessionId) await send("/sessions/" + sessionId + "/end", {}).catch(() => undefined);
  }
  return row;
}
for (let i = 0; i < cases.length; i += 2) {
  rows.push(...(await Promise.all(cases.slice(i, i + 2).map(evaluate))));
  if (live) console.log(rows.length + "/30 evaluated");
}
if (live) rows.push(...(await sales(send, catalogs, voice)));
const total = rows.length;
console.table(rows.map(({ answer: _, ...row }) => row));
const mode = live ? (useJudge ? "Live with judge" : "Live deterministic") : "Mock structure only";
const passed = rows.filter((r) => r.result === "PASS").length;
const errors = rows.filter((row) => row.result === "ERROR").length;
const title =
  mode +
  " — " +
  passed +
  "/" +
  total +
  " passed, " +
  (total - passed - errors) +
  " failed, " +
  errors +
  " errors";
console.log(title);
const dir = new URL("../../eval-results/", import.meta.url);
await mkdir(dir, { recursive: true });
const date = new Date().toISOString().slice(0, 10);
const path = new URL(
  date +
    (live
      ? "-" + (voice ? "realtime" : "text") + "-" + (process.env.EVAL_RUN ?? "local")
      : ".mock") +
    ".md",
  dir,
);
const escape = (value) => String(value).replaceAll("|", "\\|").replace(/\s+/g, " ");
const report = [
  "# " + title,
  "",
  "| # | Category | Question | Answer | Result | Judge | Reason |",
  "|---|---|---|---|---|---|---|",
  ...rows.map(
    (r) =>
      "| " +
      [
        r.id,
        r.category,
        r.question ?? cases[r.id - 1].question,
        r.answer,
        r.result,
        r.scores,
        r.reason,
      ]
        .map(escape)
        .join(" | ") +
      " |",
  ),
];
await writeFile(path, report.join("\n") + "\n");
console.log(fileURLToPath(path));
if (passed !== total) process.exitCode = 1;
