// @vitest-environment jsdom
import { act, fireEvent, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { product, renderKiosk } from "@/test/render";
import { Highlights, Showcase } from "./Highlights";

const first = product({ featured: true, featured_note: "Soft gift" });
const second = product({
  featured: true,
  id: "second",
  name: "Bakhoor",
  featured_note: "For home",
});
function setup(idle = false) {
  return renderKiosk(idle ? <Showcase /> : <Highlights />, {
    setup(store) {
      const s = store.getState();
      for (const lang of ["en", "ar"] as const)
        s.setCatalog(lang, [
          first,
          second,
          product({ featured: true, in_stock: false, name: "Unavailable" }),
        ]);
      if (!idle) s.setView({ name: "conversation" });
    },
  });
}
beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});
it("rotates silent clippings without starting a session", () => {
  const { api } = setup(true);
  expect(screen.getByRole("heading", { name: first.name })).toBeTruthy();
  act(() => vi.advanceTimersByTime(7000));
  expect(screen.getByRole("heading", { name: second.name })).toBeTruthy();
  expect(api.startSession).not.toHaveBeenCalled();
});
it("welcomes once, leaves silence alone and resets on a new visit", () => {
  const { store } = setup();
  expect(store.getState().welcomed).toBe(true);
  act(() => vi.advanceTimersByTime(60000));
  expect(store.getState().picks).toEqual([]);
  expect(screen.queryByTestId("highlights")).toBeNull();
  fireEvent.pointerDown(window);
  expect(store.getState().hostStopped).toBe(true);
  act(() => store.getState().resetVisit());
  expect(store.getState().welcomed).toBe(false);
});
