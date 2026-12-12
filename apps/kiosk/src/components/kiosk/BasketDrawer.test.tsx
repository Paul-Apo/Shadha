// @vitest-environment jsdom
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { product, renderKiosk } from "@/test/render";
import { BasketDrawer } from "./BasketDrawer";

const attar = product({
  id: "00000000-0000-4000-b000-000000000002",
  name: "Sample Attar",
  price_aed: 85,
});
const oil = product({
  id: "00000000-0000-4000-b000-000000000001",
  name: "Sample Perfume Oil 1",
  price_aed: 120.5,
});

function openBasket(lines: Array<[string, number]>) {
  return renderKiosk(<BasketDrawer />, {
    setup: (store) => {
      const s = store.getState();
      s.setCatalog("en", [attar, oil]);
      s.setView({ name: "grid" });
      for (const [id, qty] of lines) s.addToBasket(id, qty);
      s.setBasketOpen(true);
    },
  });
}

const total = () => within(screen.getByRole("dialog")).getByTestId("basket-total");
/** A price as read aloud: the figures and the currency are separate spans inside one <bdi>. */
const price = (text: string) =>
  screen.getByText((_, el) => el?.tagName === "BDI" && el.textContent === text);

describe("BasketDrawer", () => {
  it("shows each line's total and the basket total from catalog prices", () => {
    openBasket([
      [attar.id, 2],
      [oil.id, 1],
    ]);
    expect(price("AED 170")).toBeTruthy();
    expect(price("AED 120.5")).toBeTruthy();
    expect(total().textContent).toBe("AED 290.5");
  });

  it("changes quantities within 1–10 and updates the total", () => {
    const { store } = openBasket([[attar.id, 1]]);
    const less = screen.getByRole("button", { name: "One less Sample Attar" });
    const more = screen.getByRole("button", { name: "One more Sample Attar" });

    expect((less as HTMLButtonElement).disabled).toBe(true);
    for (let i = 0; i < 12; i++) fireEvent.click(more);
    expect(store.getState().basket[0]?.qty).toBe(10);
    expect((more as HTMLButtonElement).disabled).toBe(true);
    expect(total().textContent).toBe("AED 850");

    fireEvent.click(less);
    expect(store.getState().basket[0]?.qty).toBe(9);
  });

  it("removes a line and shows the empty basket", () => {
    const { store } = openBasket([[attar.id, 3]]);
    fireEvent.click(screen.getByRole("button", { name: "Remove" }));
    expect(store.getState().basket).toEqual([]);
    expect(screen.getByText("Your basket is empty.")).toBeTruthy();
  });

  it("sends ids and quantities to checkout and shows the slip", async () => {
    const { store, api } = openBasket([[attar.id, 2]]);
    store.getState().setSessionId("11111111-1111-4111-8111-111111111111");
    api.checkout.mockResolvedValueOnce({
      ok: true,
      data: {
        orders: [
          {
            orderNo: "SH-001",
            maker: { id: attar.maker_id, displayName: "Sample Maker A" },
            items: [
              {
                productId: attar.id,
                name: attar.name,
                quantity: 2,
                priceAed: 85,
                lineTotalAed: 170,
              },
            ],
            totalAed: 170,
          },
        ],
        totalAed: 170,
        recapUrl: "http://localhost:3000/r/0123456789abcdef0123456789abcdef",
      },
    } as never);

    fireEvent.click(screen.getByRole("button", { name: "Ready to pay at the counter" }));
    await waitFor(() => expect(store.getState().view.name).toBe("handoff"));
    expect(api.checkout).toHaveBeenCalledWith("11111111-1111-4111-8111-111111111111", {
      items: [{ productId: attar.id, quantity: 2 }],
    });
  });
});
