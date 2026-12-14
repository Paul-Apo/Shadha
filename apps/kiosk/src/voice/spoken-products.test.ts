import { expect, it } from "vitest";
import { product } from "@/test/render";
import { createKioskStore } from "@/lib/store";
import { mentionedProducts, showSpokenProducts } from "./spoken-products";
const items = [
  product({ id: "a", category: "bakhoor", name: "Sample Bakhoor 1", maker_name: "Maker A" }),
  product({ id: "b", category: "bakhoor", name: "Sample Bakhoor 2", maker_name: "Maker B" }),
  product({ id: "c" }),
];
it("matches speech variations, narrows by maker and honors explicit selections", () => {
  expect(mentionedProducts("Try sample bukur", items)).toEqual(["a", "b"]);
  expect(mentionedProducts("Try sample bukur from Maker B", items)).toEqual(["b"]);
  expect(mentionedProducts("Try sample bukur two", items)).toEqual(["b"]);
  expect(mentionedProducts("Try the bakhoor", items, ["b"])).toEqual(["b"]);
  expect(mentionedProducts("Sample Attar and Sample Bakhoor 1", items)).toEqual(["c", "a"]);
  expect(mentionedProducts("البخور", items)).toEqual(["a", "b"]);
  expect(
    mentionedProducts("بخور تجريبي ٢", [
      product({ id: "ar", name: "بخور تجريبي 2", category: "bakhoor" }),
    ]),
  ).toEqual(["ar"]);
  expect(
    mentionedProducts(
      "Sample Bakhoor 2",
      items.map((p) => ({ ...p, in_stock: p.id !== "b" })),
    ),
  ).toEqual([]);
});
it("shows cards as the speech arrives without interrupting a visitor's basket or product view", () => {
  const store = createKioskStore();
  store.setState({ catalog: { en: items }, view: { name: "conversation" } });
  showSpokenProducts(store, "Sample bukur");
  expect(store.getState().picks).toEqual(["a", "b"]);
  showSpokenProducts(store, "Sample bukur two");
  expect(store.getState().picks).toEqual(["b"]);
  store.getState().setBasketOpen(true);
  showSpokenProducts(store, "Sample Attar");
  expect(store.getState().picks).toEqual(["b"]);
  store.setState({
    basketOpen: false,
    view: { name: "product", productId: "a", from: { name: "grid" } },
  });
  showSpokenProducts(store, "Sample Attar");
  expect(store.getState().view.name).toBe("product");
});
