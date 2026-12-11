// @vitest-environment jsdom
import { act, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderKiosk } from "@/test/render";
import { AddedToast } from "./AddedToast";

describe("AddedToast", () => {
  it("shows after an add and hides while the basket is open", () => {
    const { store } = renderKiosk(<AddedToast />);
    act(() => store.getState().showToast("00000000-0000-4000-b000-000000000002"));
    expect(screen.getByRole("status").textContent).toContain("Added to basket");

    act(() => store.getState().setBasketOpen(true));
    expect(screen.queryByRole("status")).toBeNull();
  });
});
