import { describe, expect, it } from "vitest";
import ar from "./ar.json";
import review from "./ar.review.json";
import en from "./en.json";
import { translate } from "./index";

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("dictionaries", () => {
  it("have the same keys in English and Arabic", () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
  });

  it("use the same placeholders in both languages", () => {
    for (const key of Object.keys(en) as Array<keyof typeof en>) {
      expect(placeholders(ar[key]), key).toEqual(placeholders(en[key]));
    }
  });

  it("flag every Arabic string as needing native review until someone has reviewed it", () => {
    const flagged = new Set([...review.needsNativeReview, ...review.reviewed]);
    const unflagged = Object.keys(ar).filter((k) => !flagged.has(k));
    expect(unflagged, "add new Arabic keys to ar.review.json → needsNativeReview").toEqual([]);
  });
});

describe("translate", () => {
  it("fills placeholders", () => {
    expect(translate("en", "basket.button", { count: 3 })).toBe("Basket (3)");
    expect(translate("ar", "price.aed", { amount: "45" })).toBe("45 درهم");
  });
});
