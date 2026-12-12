// @vitest-environment jsdom
import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_ID, renderKiosk } from "@/test/render";
import { DEMO_RESET_HOLD_MS, DemoReset } from "./DemoReset";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ ok: true })),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function visiting() {
  return renderKiosk(<DemoReset />, {
    setup: (store) => {
      const s = store.getState();
      s.setView({ name: "grid" });
      s.setSessionId(SESSION_ID);
      s.addToBasket("00000000-0000-4000-b000-000000000002", 1);
    },
  });
}

describe("DemoReset", () => {
  it("Ctrl+Alt+R ends the visit, returns to attract and reloads the catalog in both languages", async () => {
    const { store, api } = visiting();
    await act(async () => {
      fireEvent.keyDown(window, { key: "r", ctrlKey: true, altKey: true });
    });
    expect(store.getState()).toMatchObject({
      view: { name: "attract" },
      basket: [],
      sessionId: null,
    });
    expect(api.endSession).toHaveBeenCalledWith(SESSION_ID);
    expect(api.searchProducts).toHaveBeenCalledWith({ lang: "en" });
    expect(api.searchProducts).toHaveBeenCalledWith({ lang: "ar" });
    expect(fetch).toHaveBeenCalledWith("/api/k/realtime/health", { cache: "no-store" });
    expect(await screen.findByText(/API and voice ready/)).toBeTruthy();
  });

  it("runs only after the hidden corner is held for the full time", async () => {
    vi.useFakeTimers();
    const { store } = visiting();
    const corner = screen.getByTestId("demo-reset-corner");

    fireEvent.pointerDown(corner);
    act(() => vi.advanceTimersByTime(DEMO_RESET_HOLD_MS - 1));
    fireEvent.pointerUp(corner);
    act(() => vi.advanceTimersByTime(DEMO_RESET_HOLD_MS));
    expect(store.getState().view.name).toBe("grid");

    fireEvent.pointerDown(corner);
    await act(async () => {
      vi.advanceTimersByTime(DEMO_RESET_HOLD_MS);
    });
    expect(store.getState().view.name).toBe("attract");
  });
});
