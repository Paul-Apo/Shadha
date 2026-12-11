import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createIdleTimer, DEFAULT_IDLE_RESET_MS, idleResetMs } from "./idle-timer";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("createIdleTimer", () => {
  it("fires once after the timeout with no touches", () => {
    const onIdle = vi.fn();
    const timer = createIdleTimer(60_000, onIdle);
    timer.touch();
    vi.advanceTimersByTime(59_999);
    expect(onIdle).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(onIdle).toHaveBeenCalledOnce();
  });

  it("restarts on every touch and stops cleanly", () => {
    const onIdle = vi.fn();
    const timer = createIdleTimer(1_000, onIdle);
    timer.touch();
    vi.advanceTimersByTime(900);
    timer.touch();
    vi.advanceTimersByTime(900);
    expect(onIdle).not.toHaveBeenCalled();
    timer.stop();
    vi.advanceTimersByTime(5_000);
    expect(onIdle).not.toHaveBeenCalled();
  });
});

describe("idleResetMs", () => {
  it("defaults to 60 s and accepts a shorter value for tests", () => {
    expect(idleResetMs(undefined)).toBe(DEFAULT_IDLE_RESET_MS);
    expect(DEFAULT_IDLE_RESET_MS).toBe(60_000);
    expect(idleResetMs("5000")).toBe(5_000);
    expect(idleResetMs("abc")).toBe(DEFAULT_IDLE_RESET_MS);
    expect(idleResetMs("10")).toBe(DEFAULT_IDLE_RESET_MS);
  });
});
