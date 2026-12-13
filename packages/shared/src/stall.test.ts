import { it, expect } from "vitest";
import { stallSummary, welcome } from "./stall.js";
const item = {
  id: "a",
  name: "Oil",
  category: "perfume_oil" as const,
  maker_name: "Maker",
  in_stock: true,
  featured: true,
  price_aed: 15,
  featured_note: "Soft",
};
const items = [
  item,
  { ...item, id: "b", in_stock: false, price_aed: 20 },
  { ...item, id: "c", featured: false },
];
it("counts approved products and selects only available highlights", () => {
  expect(stallSummary(items)).toMatchObject({
    makers: ["Maker"],
    categories: { perfume_oil: 3 },
    priceRange: { min: 15, max: 20 },
  });
  expect(welcome("en")).toContain("camel host");
  expect(welcome("ar")).toContain("جمل");
  for (const lang of ["en", "ar"] as const) {
    expect(welcome(lang).match(/[?؟]/g)).toHaveLength(1);
    expect(welcome(lang)).not.toMatch(/gift|perfume|هدية|عطر/);
  }
  expect(stallSummary([]).priceRange).toBeNull();
});

it("offers twenty distinct single-question greetings in each language", () => {
  for (const lang of ["en", "ar"] as const) {
    const lines = Array.from({ length: 20 }, (_, i) => welcome(lang, i));
    expect(new Set(lines).size).toBe(20);
    for (const line of lines) {
      expect(line.match(/[?؟]/g)).toHaveLength(1);
      expect(line).toContain(lang === "en" ? "Shada" : "شذى");
    }
  }
});
