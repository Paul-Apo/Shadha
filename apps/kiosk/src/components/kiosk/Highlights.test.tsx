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
it("shows two picks then spotlights each once on silence and resets per visit", () => {
  const { store } = setup();
  expect(store.getState().picks).toEqual([first.id, second.id]);
  act(() => vi.advanceTimersByTime(10000));
  expect(store.getState().picks).toEqual([first.id]);
  act(() => vi.advanceTimersByTime(10000));
  expect(store.getState().picks).toEqual([second.id]);
  act(() => vi.advanceTimersByTime(40000));
  expect(store.getState().hostStep).toBe(2);
  act(() => store.getState().resetVisit());
  expect(store.getState().hostStep).toBe(-1);
});
it("leaves the visitor alone after an interaction", () => {
  const { store } = setup();
  fireEvent.pointerDown(window);
  act(() => vi.advanceTimersByTime(30000));
  expect(store.getState().hostStep).toBe(0);
});
