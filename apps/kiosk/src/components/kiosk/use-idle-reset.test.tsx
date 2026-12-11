// @vitest-environment jsdom
import { act, fireEvent } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SESSION_ID, renderKiosk } from "@/test/render";
import { useIdleReset } from "./use-idle-reset";

function Idle({ ms }: { ms: number }) {
  useIdleReset(ms);
  return null;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

function visiting() {
  return renderKiosk(<Idle ms={5000} />, {
    setup: (store) => {
      const s = store.getState();
      s.setView({ name: "grid" });
      s.setSessionId(SESSION_ID);
      s.addToBasket("00000000-0000-4000-b000-000000000002", 2);
    },
  });
}

describe("useIdleReset", () => {
  it("ends the visit and clears everything after the timeout with no touch", () => {
    const { store, api } = visiting();
    act(() => vi.advanceTimersByTime(4999));
    expect(store.getState().view.name).toBe("grid");

    act(() => vi.advanceTimersByTime(1));
    expect(store.getState()).toMatchObject({
      view: { name: "attract" },
      basket: [],
      sessionId: null,
    });
    expect(api.endSession).toHaveBeenCalledWith(SESSION_ID);
  });

  it("restarts the countdown on every touch", () => {
    const { store } = visiting();
    act(() => vi.advanceTimersByTime(4000));
    fireEvent.pointerDown(window);
    act(() => vi.advanceTimersByTime(4000));
    expect(store.getState().view.name).toBe("grid");
    act(() => vi.advanceTimersByTime(1000));
    expect(store.getState().view.name).toBe("attract");
  });

  it("does nothing on the attract screen", () => {
    const { api } = renderKiosk(<Idle ms={1000} />);
    act(() => vi.advanceTimersByTime(10_000));
    expect(api.endSession).not.toHaveBeenCalled();
  });
});
