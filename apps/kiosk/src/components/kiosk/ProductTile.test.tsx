// @vitest-environment jsdom
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { product, renderKiosk } from "@/test/render";
import { ProductTile } from "./ProductTile";

describe("ProductTile", () => {
  it("stamps SAMPLE products, in the visitor's language", () => {
    renderKiosk(<ProductTile product={product({ is_sample: true })} from={{ name: "grid" }} />);
    expect(screen.getByText("SAMPLE")).toBeTruthy();
  });

  it("stamps SAMPLE in Arabic too", () => {
    renderKiosk(<ProductTile product={product({ is_sample: true })} from={{ name: "grid" }} />, {
      language: "ar",
    });
    expect(screen.getByText("عينة")).toBeTruthy();
  });

  it("has no stamp for real products", () => {
    renderKiosk(<ProductTile product={product({ is_sample: false })} from={{ name: "grid" }} />);
    expect(screen.queryByText("SAMPLE")).toBeNull();
  });

  it("opens the product page from the card", () => {
    const p = product();
    const { store } = renderKiosk(<ProductTile product={p} from={{ name: "grid" }} />);
    fireEvent.click(screen.getByRole("button", { name: new RegExp(p.name) }));
    expect(store.getState().view).toEqual({
      name: "product",
      productId: p.id,
      from: { name: "grid" },
    });
  });

  it("adds to the basket, shows the toast and counts the add", async () => {
    const p = product();
    const { store, api } = renderKiosk(<ProductTile product={p} from={{ name: "grid" }} />, {
      setup: (s) => {
        s.getState().setView({ name: "grid" });
        s.getState().setSessionId("11111111-1111-4111-8111-111111111111");
      },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add to basket" }));
    expect(store.getState().basket).toEqual([{ productId: p.id, qty: 1 }]);
    expect(store.getState().toast?.productId).toBe(p.id);
    await waitFor(() =>
      expect(api.recordEvent).toHaveBeenCalledWith(
        expect.objectContaining({ type: "product_added", productId: p.id }),
      ),
    );
  });

  it("can't add an out-of-stock product", () => {
    renderKiosk(<ProductTile product={product({ in_stock: false })} from={{ name: "grid" }} />);
    expect(screen.queryByRole("button", { name: "Add to basket" })).toBeNull();
    expect(screen.getByText(/Not available today/)).toBeTruthy();
  });
});
