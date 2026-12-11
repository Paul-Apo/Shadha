import type { ProductSummary } from "@shada/shared";
import { describe, expect, it } from "vitest";
import {
  categoriesIn,
  filterProducts,
  hasFilters,
  inBudget,
  reasonParts,
  recommend,
} from "./catalog-filters";

let n = 0;
function product(over: Partial<ProductSummary>): ProductSummary {
  n += 1;
  return {
    id: `00000000-0000-4000-b000-${String(n).padStart(12, "0")}`,
    name: `P${n}`,
    short_description: "",
    category: "attar",
    strength: "soft",
    occasions: [],
    price_aed: 50,
    in_stock: true,
    image_url: null,
    maker_id: "00000000-0000-4000-a000-00000000000a",
    is_sample: true,
    ...over,
  };
}

const attar = product({ category: "attar", strength: "soft", price_aed: 85, occasions: ["gift"] });
const bakhoor = product({
  category: "bakhoor",
  strength: "strong",
  price_aed: 100,
  occasions: ["home"],
});
const oil = product({
  category: "perfume_oil",
  strength: "medium",
  price_aed: 250,
  occasions: ["gift", "home"],
});
const craft = product({ category: "craft", strength: null, price_aed: 400 });
const soldOut = product({ category: "bakhoor", in_stock: false, occasions: ["home"] });
const all = [attar, bakhoor, oil, craft, soldOut];

describe("budgets", () => {
  it("puts 100 and 250 in the middle band", () => {
    expect(inBudget(99.99, "under100")).toBe(true);
    expect(inBudget(100, "under100")).toBe(false);
    expect(inBudget(100, "100to250")).toBe(true);
    expect(inBudget(250, "100to250")).toBe(true);
    expect(inBudget(250, "over250")).toBe(false);
    expect(inBudget(250.5, "over250")).toBe(true);
  });
});

describe("filterProducts", () => {
  it("combines category, strength, budget and occasion", () => {
    expect(filterProducts(all, {})).toHaveLength(5);
    expect(filterProducts(all, { category: "bakhoor" })).toEqual([bakhoor, soldOut]);
    expect(filterProducts(all, { strength: "medium" })).toEqual([oil]);
    expect(filterProducts(all, { budget: "100to250" })).toEqual([bakhoor, oil]);
    expect(filterProducts(all, { occasion: "gift", budget: "under100" })).toEqual([attar]);
  });

  it("never matches a strength filter against products with no strength", () => {
    expect(filterProducts([craft], { strength: "soft" })).toEqual([]);
  });

  it("reports whether any filter is set", () => {
    expect(hasFilters({})).toBe(false);
    expect(hasFilters({ budget: "over250" })).toBe(true);
  });

  it("lists only categories present in the catalog", () => {
    expect(categoriesIn(all)).toEqual(["attar", "bakhoor", "craft", "perfume_oil"]);
  });
});

describe("recommend", () => {
  it("returns in-stock matches only, at most four", () => {
    expect(recommend(all, "home")).toEqual([bakhoor, oil]);
    expect(recommend(all, "bakhoor")).toEqual([bakhoor]);
    const many = Array.from({ length: 6 }, () => product({}));
    expect(recommend(many, "everything")).toHaveLength(4);
  });
});

describe("reasonParts", () => {
  it("is made only of catalog fields, preferring the occasion that was asked for", () => {
    expect(reasonParts(oil, "home")).toEqual({
      strength: "medium",
      occasion: "home",
      priceAed: 250,
    });
    expect(reasonParts(oil)).toEqual({ strength: "medium", occasion: "gift", priceAed: 250 });
    expect(reasonParts(craft)).toEqual({ strength: null, occasion: null, priceAed: 400 });
  });
});
