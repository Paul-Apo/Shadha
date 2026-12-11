import { MAX_BASKET_LINES, type ProductSummary } from "@shada/shared";
import { describe, expect, it } from "vitest";
import { MAX_QTY, basketCount, createKioskStore, displayTotal } from "./store";

describe("kiosk store", () => {
  it("keeps only product ids and quantities in the basket, merging repeat adds", () => {
    const store = createKioskStore();
    store.getState().addToBasket("a");
    store.getState().addToBasket("a", 2);
    store.getState().addToBasket("b");
    expect(store.getState().basket).toEqual([
      { productId: "a", qty: 3 },
      { productId: "b", qty: 1 },
    ]);
    expect(basketCount(store.getState().basket)).toBe(4);
  });

  it("keeps quantities between 1 and 10; only remove drops a line", () => {
    const store = createKioskStore();
    expect(MAX_QTY).toBe(10);
    store.getState().addToBasket("a", 999);
    expect(store.getState().basket[0]?.qty).toBe(10);
    store.getState().setQuantity("a", 0);
    expect(store.getState().basket[0]?.qty).toBe(1);
    store.getState().removeFromBasket("a");
    expect(store.getState().basket).toEqual([]);

    for (let i = 0; i < MAX_BASKET_LINES + 5; i++) store.getState().addToBasket(`p${i}`);
    expect(store.getState().basket).toHaveLength(MAX_BASKET_LINES);
  });

  it("resetVisit forgets the visitor but keeps whether the API is reachable", () => {
    const store = createKioskStore({ language: "ar" });
    const s = store.getState();
    s.setSessionId("session");
    s.addToBasket("a");
    s.setView({ name: "grid" });
    s.setFilters({ budget: "under100" });
    s.setBasketOpen(true);
    s.showToast("a");
    s.setCatalog("en", []);
    s.setOnline(false);
    s.resetVisit();

    expect(store.getState()).toMatchObject({
      language: "en",
      sessionId: null,
      basket: [],
      view: { name: "attract" },
      filters: {},
      basketOpen: false,
      toast: null,
      online: false,
    });
    // The catalog isn't visitor data, so it is kept.
    expect(store.getState().catalog.en).toEqual([]);
  });

  it("works out the display total in fils from catalog prices", () => {
    const catalog = [
      { id: "a", price_aed: 0.1 },
      { id: "b", price_aed: 120 },
    ] as ProductSummary[];
    expect(
      displayTotal(
        [
          { productId: "a", qty: 3 },
          { productId: "b", qty: 2 },
        ],
        catalog,
      ),
    ).toBe(240.3);
    expect(displayTotal([{ productId: "x", qty: 1 }], undefined)).toBe(0);
  });
});
