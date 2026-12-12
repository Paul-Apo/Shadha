import { expect, it } from "vitest";
import { startTour, guidePick } from "./story.js";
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
it("leads with a maker story and a concrete second choice, and shows exactly those scents", () => {
  const visit = startTour(
    "I want a perfume for my mother, but I'm not sure where to start.",
    "en",
    [oil, rose],
  );
  expect(visit?.reply).toContain(rose.story);
  expect(visit?.reply).toContain("Citrus with orange blossom");
  expect(visit?.show.arguments.ids).toEqual(["rose", "oil"]);
});
it("answers a named Arabic story request and invites a smell without claiming testers", () => {
  const visit = startTour("وش قصة عطر الورد؟", "ar", [
    { ...rose, name: "عطر الورد", story: "فكرة العطر من حديقة البيت." },
  ]);
  expect(visit?.reply).toContain("حديقة البيت");
  expect(visit?.reply).toContain("تشمّه");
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
