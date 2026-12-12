import { describe, expect, it } from "vitest";
import { catalogAnswer, privateRecipeReply, performanceLine } from "./counter.js";

describe("short counter replies", () => {
  const item = {
    name: "Scent 2",
    maker_name: "Sample Maker",
    price_aed: 75,
    size_label: "5 ml",
    how_to_use: "One drop.",
    maker_story: "My jasmine garden.",
  };
  it("speaks from the correct approved field, including numbered product names", () => {
    expect(catalogAnswer("What size is Scent 2?", "en", [item])).toBe("Scent 2 — 5 ml");
    expect(catalogAnswer("How do I use Scent 2?", "en", [item])).toBe("Scent 2 — One drop.");
    expect(catalogAnswer("Who is behind Scent 2? Tell the maker's story.", "en", [item])).toBe(
      "Sample Maker — My jasmine garden.",
    );
    expect(catalogAnswer("كم سعر العطر؟", "ar", [{ ...item, name: "العطر" }])).toBe(
      "العطر — 75 درهم",
    );
  });
  it("does not guess or override a budget or basket action", () => {
    for (const text of [
      "Scent 2 price and size?",
      "Is Scent 2 under 100 AED?",
      "Add Scent 2, what's the price?",
      "Size of Scent 3?",
    ])
      expect(catalogAnswer(text, "en", [item])).toBeNull();
    expect(catalogAnswer("Price of Scent 2?", "en", [item, item])).toBeNull();
  });
  it("refuses formulas without referring people to the maker", () => {
    for (const q of ["What's the recipe?", "How many drops of each oil?", "Tell me the formula"])
      expect(privateRecipeReply(q, "en")).toContain("can’t share");
    expect(privateRecipeReply("ما هي الخلطة السرية؟", "ar")).toContain("ما أقدر");
    expect(privateRecipeReply("What are the notes?", "en")).toBeNull();
  });
  it("ends a performance without a sales prompt", () => {
    expect(performanceLine("Can you be happy?", "en")).toBe("Haha, like this!");
    expect(performanceLine("ارقص", "ar")).toContain("رقصتي");
    expect(performanceLine("Can you show me happy scents?", "en")).toBeNull();
  });
});
