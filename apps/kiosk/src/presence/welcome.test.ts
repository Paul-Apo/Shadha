import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BOW_AFTER_MS, BOW_MS, welcome } from "./welcome";

function camel(waiting = () => true) {
  const steps: string[] = [];
  return {
    steps,
    notice: () => steps.push("notice"),
    bow: () => steps.push("bow"),
    start: () => steps.push("opening line"),
    stillWaiting: waiting,
  };
}

describe("welcome", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("notices, bows, and only then starts the visit with the opening line", () => {
    const c = camel();
    welcome(c);
    expect(c.steps).toEqual(["notice"]);
    vi.advanceTimersByTime(BOW_AFTER_MS);
    expect(c.steps).toEqual(["notice", "bow"]);
    vi.advanceTimersByTime(BOW_MS - 1);
    expect(c.steps).toEqual(["notice", "bow"]);
    vi.advanceTimersByTime(1);
    expect(c.steps).toEqual(["notice", "bow", "opening line"]);
  });

  it("doesn't bow or start a second visit if the visitor tapped meanwhile", () => {
    let waiting = true;
    const c = camel(() => waiting);
    welcome(c);
    waiting = false;
    vi.advanceTimersByTime(BOW_AFTER_MS + BOW_MS);
    expect(c.steps).toEqual(["notice"]);
  });

  it("can be cancelled, for example when the kiosk unmounts", () => {
    const c = camel();
    const stop = welcome(c);
    vi.advanceTimersByTime(BOW_AFTER_MS);
    stop();
    vi.advanceTimersByTime(BOW_MS);
    expect(c.steps).toEqual(["notice", "bow"]);
  });
});
