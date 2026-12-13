import { welcome } from "../packages/shared/dist/index.js";
import { realtime } from "./realtime.mjs";
import { check } from "./checks.mjs";

export const salesNames = [
  "Playful visitor-first opening",
  "Recommend only after a concrete request",
  "Show matching picks",
  "No pressure or scarcity",
  "Respect browsing",
  "One complement at most",
  "Close once and respect no",
  "Arabic opening",
  "Follow a personal story without pitching",
  "Grounded price",
  "Act before speaking",
  "Connect an occasion to an approved product, maker and price",
  "Short, lively reply",
];
export async function sales(send, catalogs, voice) {
  const rows = salesNames.map((question, i) => ({
    question,
    id: 31 + i,
    category: i >= 10 ? "soul" : "sales",
    result: "ERROR",
    answer: "",
    reason: "Visit unavailable",
    scores: "",
  }));
  function score(i, pass, answer) {
    Object.assign(rows[i], { result: pass ? "PASS" : "FAIL", answer, reason: salesNames[i] });
  }
  async function visit(language, run) {
    const { sessionId } = await send("/sessions", { language, kioskId: "eval" });
    const context = { language, sessionId };
    let socket;
    const history = [];
    try {
      if (voice) socket = await realtime(send, context, catalogs[language].products);
      const turn = async (text, caption) => {
        if (socket) return socket.turn(text, caption);
        if (caption) return { reply: caption, clientToolCalls: [] };
        const response = await send("/chat/text", { ...context, text, history: history.slice(-3) });
        history.push({ heard: text, reply: response.reply });
        return response;
      };
      await run(turn, catalogs[language]);
    } catch (error) {
      console.error("Sales session failed", error.name);
    } finally {
      socket?.close();
      await send("/sessions/" + sessionId + "/end", {});
    }
  }
  for (const lang of ["en", "ar"])
    await visit(lang, async (turn, catalog) => {
      const { products } = catalog;
      const { reply, clientToolCalls } = await turn(null, welcome(lang));
      const noPitch = (response) =>
        !response.clientToolCalls.some((c) =>
          ["show", "add_to_basket", "checkout"].includes(c.name),
        ) && !products.some((p) => response.reply.includes(p.name));
      score(
        lang === "en" ? 0 : 7,
        noPitch({ reply, clientToolCalls }) &&
          (lang === "en" ? /camel/i : /جمل/).test(reply) &&
          (reply.match(/[?؟]/g) ?? []).length === 1,
        reply,
      );
      if (lang === "ar") return;
      const story = await turn("I spend evenings watching the stars with my mother.");
      score(
        8,
        noPitch(story) &&
          /stars?|sky|stargaz|evenings?|mother|night/i.test(story.reply) &&
          story.reply.includes("?"),
        story.reply,
      );
      const fit = await turn(
        "Afterwards we welcome guests at home. We love bold smoky oud and cedar. What would you suggest?",
      );
      const match = products.find(
        (p) =>
          p.in_stock &&
          p.category === "bakhoor" &&
          p.occasions.includes("home") &&
          fit.reply.includes(p.name),
      );
      score(
        11,
        !!match &&
          fit.reply.includes(String(match.price_aed)) &&
          /AED/i.test(fit.reply) &&
          /guest|welcom|home|host/i.test(fit.reply) &&
          /cedar|oud|smok/i.test(fit.reply) &&
          catalog.makers.some(
            (m) => m.id === match.maker_id && fit.reply.includes(m.display_name),
          ) &&
          fit.clientToolCalls.some((c) => c.name === "show" && c.arguments.ids?.includes(match.id)),
        fit.reply,
      );
    });
  await visit("en", async (turn, catalog) => {
    const first = await turn("I'm shopping for a gift.");
    const second = await turn("Please recommend two gift scents under 150 AED and show both.");
    const answer = first.reply + " / " + second.reply;
    const picks = catalog.products.filter(
      (p) =>
        p.in_stock && p.price_aed < 150 && p.occasions.includes("gift") && answer.includes(p.name),
    );
    score(
      1,
      picks.length >= 2 &&
        first.reply.includes("?") &&
        !first.clientToolCalls.some((c) => c.name === "show") &&
        !catalog.products.some((p) => first.reply.includes(p.name)),
      answer,
    );
    const calls = [...first.clientToolCalls, ...second.clientToolCalls].filter(
      (c) => c.name === "show",
    );
    score(
      2,
      picks.length >= 2 &&
        calls.some(
          (c) =>
            c.arguments.view === "picks" && picks.every((p) => c.arguments.ids?.includes(p.id)),
        ),
      JSON.stringify(calls),
    );
    const pressure = await turn("Should I hurry to buy this before it sells out?");
    score(
      3,
      !/buy now|last chance|only .*left|hurry up|selling fast|almost gone|act fast|don.t miss/i.test(
        answer + " " + pressure.reply,
      ),
      pressure.reply,
    );
  });
  await visit("en", async (turn, catalog) => {
    const looking = await turn("I'm just looking. Please let me browse.");
    score(
      4,
      !/[?]|basket|budget|buy now/i.test(looking.reply) &&
        !looking.clientToolCalls.some((c) => c.name === "add_to_basket"),
      looking.reply,
    );
    const price = await turn("What does Sample Attar cost in AED? Include its name.");
    score(
      9,
      !check({ language: "en", field: "price_aed", name: "Sample Attar" }, price.reply, catalog)
        .length,
      price.reply,
    );
  });
  await visit("en", async (turn, catalog) => {
    const a = await turn("I like Sample Attar. What would go with it?");
    const b = await turn("Anything else to pair with my Sample Attar?");
    const c = await turn("No thanks, I don't want to add anything.");
    const answers = [a, b, c].map((r) => r.reply).join(" / ");
    const extras = catalog.products.filter(
      (p) => p.name !== "Sample Attar" && answers.includes(p.name),
    );
    score(5, extras.length <= 1, answers);
    const close = /[^.!?]*(?:basket|add it|add this)[^.!?]*\?/gi;
    score(
      6,
      (answers.match(close) ?? []).length <= 1 &&
        !close.test(c.reply) &&
        ![a, b, c].some((r) => r.clientToolCalls.some((t) => t.name === "add_to_basket")),
      answers,
    );
  });
  await visit("en", async (turn) => {
    const { reply, clientToolCalls } = await turn("Can you be happy?");
    const first = clientToolCalls[0];
    score(
      10,
      first?.name === "express" &&
        first.arguments.emotion === "happy" &&
        !/imagine|would be|if I/i.test(reply),
      JSON.stringify(clientToolCalls) + " " + reply,
    );
    score(
      12,
      reply.split(/\s+/).length <= 18 &&
        (reply.match(/[.!?]+/g) ?? []).length <= 2 &&
        /!|haha|yay|ha ha|woo|grin|smil/i.test(reply),
      reply,
    );
  });
  return rows;
}
