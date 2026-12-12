import { describe, expect, it } from "vitest";
import { LOUD_FOR_MS, LOUD_LEVEL, createLoudnessWatch, micLevel } from "./mic-level";

describe("micLevel", () => {
  it("is 0 for silence and 1 for a full-scale signal", () => {
    expect(micLevel(new Float32Array(256))).toBe(0);
    expect(micLevel(new Float32Array(256).fill(1))).toBe(1);
  });

  it("puts quiet speech below the loud threshold and a roaring crowd above it", () => {
    expect(micLevel(new Float32Array(256).fill(0.01))).toBeLessThan(LOUD_LEVEL); // -40 dBFS
    expect(micLevel(new Float32Array(256).fill(0.2))).toBeGreaterThan(LOUD_LEVEL); // -14 dBFS
  });
});

describe("createLoudnessWatch", () => {
  it("warns only after the room stays loud for the full time", () => {
    const watch = createLoudnessWatch();
    expect(watch(0.9, 0, false)).toBe(false);
    expect(watch(0.9, LOUD_FOR_MS - 1, false)).toBe(false);
    expect(watch(0.9, LOUD_FOR_MS, false)).toBe(true);
  });

  it("ignores a short burst and the visitor's own voice", () => {
    const watch = createLoudnessWatch();
    watch(0.9, 0, false);
    watch(0.2, 500, false);
    expect(watch(0.9, LOUD_FOR_MS + 400, false)).toBe(false);

    const talking = createLoudnessWatch();
    talking(0.95, 0, true);
    expect(talking(0.95, LOUD_FOR_MS * 2, true)).toBe(false);
  });

  it("clears once the room is clearly quieter", () => {
    const watch = createLoudnessWatch();
    watch(0.9, 0, false);
    expect(watch(0.9, LOUD_FOR_MS, false)).toBe(true);
    expect(watch(LOUD_LEVEL - 0.05, LOUD_FOR_MS + 100, false)).toBe(true);
    expect(watch(0.3, LOUD_FOR_MS + 200, false)).toBe(false);
  });
});
