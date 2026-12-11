import { describe, expect, it } from "vitest";
import { DIRECTIONS, cuesBetween, type Snapshot } from "./camel-direction";

const at = (view: Snapshot["view"], over: Partial<Snapshot> = {}): Snapshot => ({
  view,
  productId: null,
  toastKey: null,
  ...over,
});

describe("cuesBetween", () => {
  it("greets on the first tap", () => {
    expect(cuesBetween(at("attract"), at("conversation"))).toEqual(["start"]);
  });

  it("is curious about each product opened", () => {
    expect(cuesBetween(at("grid"), at("product", { productId: "a" }))).toEqual(["product"]);
    expect(
      cuesBetween(at("product", { productId: "a" }), at("product", { productId: "b" })),
    ).toEqual(["product"]);
    expect(
      cuesBetween(at("product", { productId: "a" }), at("product", { productId: "a" })),
    ).toEqual([]);
  });

  it("hops on every item added, including a repeat of the same item", () => {
    expect(cuesBetween(at("product", { toastKey: 1 }), at("product", { toastKey: 2 }))).toEqual([
      "added",
    ]);
    expect(cuesBetween(at("product", { toastKey: 2 }), at("product", { toastKey: null }))).toEqual(
      [],
    );
  });

  it("is happy at the checkout slip, bows on Done and returns quietly on the idle reset", () => {
    expect(cuesBetween(at("conversation"), at("handoff"))).toEqual(["checkout"]);
    expect(cuesBetween(at("handoff"), at("attract"))).toEqual(["done"]);
    expect(cuesBetween(at("grid", { toastKey: 3 }), at("attract"))).toEqual(["reset"]);
  });
});

describe("DIRECTIONS", () => {
  it("follows the emotion mapping", () => {
    expect(DIRECTIONS.start).toEqual({ emotion: "happy", trigger: "greet" });
    expect(DIRECTIONS.product).toEqual({ emotion: "curious" });
    expect(DIRECTIONS.added).toEqual({ emotion: "excited", trigger: "hop" });
    expect(DIRECTIONS.askMaker).toEqual({ emotion: "serious" });
    expect(DIRECTIONS.checkout).toEqual({ emotion: "happy" });
    expect(DIRECTIONS.done).toEqual({ emotion: "idle", trigger: "bow" });
    expect(DIRECTIONS.reset).toEqual({ emotion: "idle" });
  });
});
