import { it, expect } from "vitest";
import { budgetRequest, budgetReply, pairingReply, shownPicks } from "./selling.js";
const oil = { name: "Amber Oil", maker_id: "a", in_stock: true };
const oud = { ...oil, name: "Oud", featured: true, featured_note: "Pairs well with Amber Oil" };
const question = "What would go with Amber Oil?";
it("requires the same maker's explicit pairing and never adds a second suggestion", () => {
  expect(pairingReply(question, "en", [oil, oud], false)).toContain("Oud");
  for (const other of [
    { ...oud, maker_id: "b" },
    { ...oud, in_stock: false },
    { ...oud, featured: false },
  ]) {
    expect(pairingReply(question, "en", [oil, other], false)).not.toContain("Oud");
  }
  expect(pairingReply(question, "en", [oil, oud], true)).not.toContain("Oud");
  expect(pairingReply("How much is it?", "en", [oil, oud], false)).toBeNull();
});

it("keeps both named and displayed recommendations strictly below the ceiling", () => {
  const p = {
    ...oil,
    category: "attar" as const,
    price_aed: 50,
    occasions: ["gift"],
    strength: "soft" as const,
  };
  const items = [
    { ...p, id: "a" },
    { ...p, id: "b", name: "Oud", price_aed: 70 },
    { ...p, id: "c", name: "Rose", price_aed: 100 },
  ];
  for (const text of ["Show me two gift scents under AED 100", "اقترح عطور هدية أقل من ١٠٠ درهم"]) {
    const query = budgetRequest(text);
    if (!query) throw Error("Expected a budget request");
    const answer = budgetReply(query, "en", items);
    expect(answer?.show.arguments.ids).toEqual(["a", "b"]);
    expect(answer?.reply).toContain("Amber Oil");
    expect(answer?.reply).toContain("Oud");
    expect(answer?.reply).not.toContain("Rose");
  }
  expect(budgetRequest("Show me a gift under 100 USD")).toBeNull();
});

it("leaves personal stories, extra constraints and refusals for a contextual response", () => {
  for (const words of [
    "I was looking for a gift under AED 100 when I met my friend",
    "Show me a gift for my mother under AED 150",
    "I’m just browsing for gifts under AED 100",
    "اقترح هدية لأمي أقل من ١٥٠ درهم",
  ]) {
    expect(budgetRequest(words)).toBeNull();
  }
});

it("tells the story only after narrowing a budget request to one choice", () => {
  const item = {
    ...oil,
    id: "a",
    category: "attar" as const,
    price_aed: 50,
    occasions: ["gift"],
    strength: "soft" as const,
    story: "The maker remembered a box of Eid sweets.",
  };
  const request = budgetRequest("Show me a gift under AED 80");
  if (!request) throw new Error("Expected budget request");
  const products = [
    item,
    { ...item, id: "b", price_aed: 60, name: "Other", story: "A garden at night." },
  ];
  expect(budgetReply(request, "en", products)?.reply).toBe(item.name + " — " + item.story);
  expect(budgetReply({ ...request, count: 2 }, "en", products)?.reply).not.toContain(item.story);
});

it("returns a short approved story with the card shown to the voice and text guides", () => {
  const item = {
    ...oil,
    id: "a",
    price_aed: 85,
    strength: "soft" as const,
    story: "The first bottle was for Eid. The maker kept it.",
  };
  expect(shownPicks(["a"], [item])?.[0]?.story).toBe("The first bottle was for Eid.");
  expect(
    shownPicks(["a"], [{ ...item, story: "SAMPLE — placeholder story." }])?.[0]?.story,
  ).toBeNull();
});
