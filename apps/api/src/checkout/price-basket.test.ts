import type { PublicProduct } from "@shada/shared";
import { describe, expect, it } from "vitest";
import { priceBasket } from "./price-basket.js";

const MAKER_A = "00000000-0000-4000-a000-00000000000a";
const MAKER_B = "00000000-0000-4000-a000-00000000000b";

function product(id: string, makerId: string, price: number, inStock = true): PublicProduct {
  return {
    id,
    maker_id: makerId,
    price_aed: price,
    in_stock: inStock,
  } as PublicProduct;
}

const P1 = "00000000-0000-4000-b000-000000000001";
const P2 = "00000000-0000-4000-b000-000000000002";
const P3 = "00000000-0000-4000-b000-000000000003";
const catalog = new Map([
  [P1, product(P1, MAKER_A, 0.1)],
  [P2, product(P2, MAKER_B, 85)],
  [P3, product(P3, MAKER_A, 45, false)],
]);

describe("priceBasket", () => {
  it("splits the basket into one order per maker, with catalog prices", () => {
    const result = priceBasket(
      [
        { productId: P1, quantity: 3 },
        { productId: P2, quantity: 2 },
      ],
      catalog,
    );
    expect(result).toMatchObject({
      status: "ok",
      totalAed: 170.3,
      baskets: [
        { makerId: MAKER_A, totalAed: 0.3, lines: [{ quantity: 3, lineTotalAed: 0.3 }] },
        { makerId: MAKER_B, totalAed: 170, lines: [{ quantity: 2, lineTotalAed: 170 }] },
      ],
    });
  });

  it("merges repeated lines for the same product", () => {
    const result = priceBasket(
      [
        { productId: P2, quantity: 1 },
        { productId: P2, quantity: 2 },
      ],
      catalog,
    );
    expect(result.status === "ok" && result.baskets[0]?.lines).toHaveLength(1);
    expect(result.status === "ok" && result.totalAed).toBe(255);
  });

  it("refuses unknown and out-of-stock products", () => {
    const unknown = "00000000-0000-4000-b000-0000000000ff";
    expect(priceBasket([{ productId: unknown, quantity: 1 }], catalog)).toEqual({
      status: "unknown_product",
      productId: unknown,
    });
    expect(priceBasket([{ productId: P3, quantity: 1 }], catalog)).toEqual({
      status: "out_of_stock",
      productId: P3,
    });
  });
});
