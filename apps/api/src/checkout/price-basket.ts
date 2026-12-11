import type { CheckoutRequest, PublicProduct } from "@shada/shared";

export interface PricedLine {
  product: PublicProduct;
  quantity: number;
  lineTotalAed: number;
}

export interface MakerBasket {
  makerId: string;
  lines: PricedLine[];
  totalAed: number;
}

export type PricingResult =
  | { status: "ok"; baskets: MakerBasket[]; totalAed: number }
  | { status: "unknown_product"; productId: string }
  | { status: "out_of_stock"; productId: string };

const toFils = (aed: number): number => Math.round(aed * 100);
const toAed = (fils: number): number => fils / 100;

/**
 * Prices a basket from the approved catalog and splits it into one basket per
 * maker, in the order products were first added. Repeated lines for the same
 * product are merged. Prices come only from the catalog. Totals are worked
 * out in fils so they never pick up floating-point errors.
 */
export function priceBasket(
  items: CheckoutRequest["items"],
  catalog: ReadonlyMap<string, PublicProduct>,
): PricingResult {
  const quantities = new Map<string, number>();
  for (const item of items) {
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }

  const byMaker = new Map<string, PricedLine[]>();
  for (const [productId, quantity] of quantities) {
    const product = catalog.get(productId);
    if (!product) return { status: "unknown_product", productId };
    if (!product.in_stock) return { status: "out_of_stock", productId };
    const lines = byMaker.get(product.maker_id) ?? [];
    lines.push({ product, quantity, lineTotalAed: toAed(toFils(product.price_aed) * quantity) });
    byMaker.set(product.maker_id, lines);
  }

  const baskets = [...byMaker].map(([makerId, lines]) => ({
    makerId,
    lines,
    totalAed: toAed(lines.reduce((sum, line) => sum + toFils(line.lineTotalAed), 0)),
  }));
  const totalAed = toAed(baskets.reduce((sum, basket) => sum + toFils(basket.totalAed), 0));
  return { status: "ok", baskets, totalAed };
}
