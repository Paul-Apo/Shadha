import { describe, expect, it } from "vitest";
import { dictionaries, translate, type MessageKey } from "./index";
import review from "./ar.review.json";
import arJson from "./ar.json";
import enJson from "./en.json";

const { en, ar } = dictionaries;

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe("dictionaries", () => {
  it("have the same keys in English and Arabic", () => {
    expect(Object.keys(ar).sort()).toEqual(Object.keys(en).sort());
    expect(Object.keys(arJson.recap).sort()).toEqual(Object.keys(enJson.recap).sort());
  });

  it("use the same placeholders in both languages", () => {
    for (const key of Object.keys(en) as MessageKey[]) {
      expect(placeholders(ar[key]), key).toEqual(placeholders(en[key]));
    }
    for (const key of Object.keys(enJson.recap) as Array<keyof typeof enJson.recap>) {
      expect(placeholders(arJson.recap[key]), `recap.${key}`).toEqual(
        placeholders(enJson.recap[key]),
      );
    }
  });

  it("flag every Arabic string as needing native review until someone has reviewed it", () => {
    const flagged = new Set([...review.needsNativeReview, ...review.reviewed]);
    const keys = [...Object.keys(ar), ...Object.keys(arJson.recap).map((k) => `recap.${k}`)];
    const unflagged = keys.filter((k) => !flagged.has(k));
    expect(unflagged, "add new Arabic keys to ar.review.json → needsNativeReview").toEqual([]);
  });
});

describe("translate", () => {
  it("fills placeholders", () => {
    expect(translate("en", "basket.button", { count: 3 })).toBe("Basket (3)");
    expect(translate("ar", "price.aed", { amount: "45" })).toBe("45 درهم");
  });
});
