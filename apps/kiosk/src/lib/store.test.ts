import { MAX_BASKET_LINES, MAX_ITEM_QUANTITY } from "@shada/shared";
import { describe, expect, it } from "vitest";
import { basketCount, createKioskStore } from "./store";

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

  it("clamps quantities to the API's limits and removes lines set to zero", () => {
    const store = createKioskStore();
    store.getState().addToBasket("a", 999);
    expect(store.getState().basket[0]?.qty).toBe(MAX_ITEM_QUANTITY);
    store.getState().setQuantity("a", 0);
    expect(store.getState().basket).toEqual([]);

    for (let i = 0; i < MAX_BASKET_LINES + 5; i++) store.getState().addToBasket(`p${i}`);
    expect(store.getState().basket).toHaveLength(MAX_BASKET_LINES);
  });

  it("resetVisit forgets the visitor but keeps whether the API is reachable", () => {
    const store = createKioskStore({ language: "ar" });
    const s = store.getState();
    s.setSessionId("session");
    s.addToBasket("a");
    s.setView({ name: "basket" });
    s.setOnline(false);
    s.resetVisit();

    expect(store.getState()).toMatchObject({
      language: "en",
      sessionId: null,
      basket: [],
      view: { name: "attract" },
      online: false,
    });
  });
});
