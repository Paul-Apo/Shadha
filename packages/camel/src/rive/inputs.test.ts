import { EMOTIONS } from "@shada/shared";
import { describe, expect, it } from "vitest";
import { emotionInput, smoothMouth } from "./inputs.js";

describe("emotionInput", () => {
  it("numbers the emotions as Camel_SM expects", () => {
    expect(EMOTIONS.map(emotionInput)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(emotionInput("idle")).toBe(0);
    expect(emotionInput("laugh")).toBe(2);
    expect(emotionInput("thinking")).toBe(6);
  });
});

describe("smoothMouth", () => {
  it("moves toward the target without jumping there", () => {
    const next = smoothMouth(0, 100, 16);
    expect(next).toBeGreaterThan(0);
    expect(next).toBeLessThan(100);
  });

  it("opens faster than it closes", () => {
    const opened = smoothMouth(0, 100, 16);
    const closed = 100 - smoothMouth(100, 0, 16);
    expect(opened).toBeGreaterThan(closed);
  });

  it("settles exactly on the target", () => {
    let v = 0;
    for (let i = 0; i < 120; i++) v = smoothMouth(v, 60, 16);
    expect(v).toBe(60);
  });

  it("clamps the target to 0–100 and ignores bad values", () => {
    let v = 50;
    for (let i = 0; i < 200; i++) v = smoothMouth(v, 250, 16);
    expect(v).toBe(100);
    for (let i = 0; i < 200; i++) v = smoothMouth(v, Number.NaN, 16);
    expect(v).toBe(0);
  });

  it("does nothing when no time has passed", () => {
    expect(smoothMouth(30, 80, 0)).toBe(30);
  });
});
