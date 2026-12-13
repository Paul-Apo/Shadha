import { expect, it } from "vitest";
import { startTour, guidePick, occasionPick } from "./story.js";
const oil = {
  id: "oil",
  name: "Citrus",
  category: "perfume_oil" as const,
  story: "A garden at dusk.",
  maker_name: "A",
  strength: "soft" as const,
  short_description: "Orange blossom.",
  in_stock: true,
  price_aed: 60,
  occasions: ["gift"],
};
const rose = {
  ...oil,
  id: "rose",
  name: "Rose Mist",
  featured: true,
  story: "The maker remembered a box of Eid sweets.",
};
it("leaves a visitor’s story and vague gift requests to conversation", () => {
  for (const words of [
    "I bought a gift for my mother",
    "I need a gift",
    "I bake for my mother",
    "أمي تحب الحكايات",
    "هدية لأمي",
    "Where should I start?",
    "No thanks, just browsing",
  ]) {
    expect(startTour(words, "en", [oil, rose])).toBeNull();
  }
});
it("connects a touch request to its occasion, maker, approved story and price", () => {
  const pitch = occasionPick(rose, "en", "gift");
  expect(pitch).toContain("mother");
  expect(pitch).toContain(rose.story);
  expect(pitch).toContain("Rose Mist from A at 60 AED");
  expect(occasionPick(rose, "ar", "gift")).toContain("60 درهم");
  expect(occasionPick(rose, "en", "home")).toBeNull();
});
it("answers a named Arabic story request directly", () => {
  const visit = startTour("وش قصة عطر الورد؟", "ar", [
    { ...rose, name: "عطر الورد", story: "فكرة العطر من حديقة البيت." },
  ]);
  expect(visit?.reply).toContain("حديقة البيت");
  expect(visit?.show.arguments.ids).toEqual(["rose"]);
});
it("keeps preferences, price questions and refusals out of the generic pitch", () => {
  for (const text of [
    "I'm just looking for now, no gift",
    "I need a soft gift",
    "Give the price of Rose Mist",
    "I'm looking for a gift under 80 AED",
    "I don't want a gift",
  ]) {
    expect(startTour(text, "en", [rose])).toBeNull();
  }
  expect(startTour("I need a gift", "en", [{ ...rose, in_stock: false }])).toBeNull();
  expect(
    guidePick({ ...rose, story: "", short_description: "SAMPLE — placeholder description" }, "en"),
  ).toBeNull();
});
