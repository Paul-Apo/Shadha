import { it, expect } from "vitest";
import { stallSummary, welcome, highlight } from "./stall.js";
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
  expect(welcome(items, "en")).toMatchObject({
    ids: ["a"],
    reply: expect.stringContaining("Maker — we have perfume oil"),
  });
  expect(welcome(items, "ar").reply).toContain("دهن عطر");
  expect(highlight(items, "en", 0)?.reply).toContain("Soft");
  expect(highlight(items, "en", 1)).toBeNull();
  expect(highlight([item, item, item], "en", 2)).toBeNull();
  expect(stallSummary([]).priceRange).toBeNull();
});
