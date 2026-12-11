import { describe, expect, it } from "vitest";
import { seededRandom } from "../random.js";
import { createFakeSpeech } from "./fake-speech.js";
import { rms, rmsToMouth, smooth } from "./level.js";

describe("audio level", () => {
  it("computes RMS", () => {
    expect(rms([])).toBe(0);
    expect(rms([0.5, -0.5, 0.5, -0.5])).toBeCloseTo(0.5);
  });

  it("gates room noise and caps at 100", () => {
    expect(rmsToMouth(0.005)).toBe(0);
    expect(rmsToMouth(0.1)).toBeGreaterThan(40);
    expect(rmsToMouth(0.9)).toBe(100);
  });

  it("opens faster than it closes", () => {
    const up = smooth(0, 100, 16);
    const down = 100 - smooth(100, 0, 16);
    expect(up).toBeGreaterThan(down);
  });
});

describe("fake speech", () => {
  it("has syllables and pauses, within 0–100", () => {
    const speak = createFakeSpeech(seededRandom(3));
    const values = Array.from({ length: 600 }, (_, i) => speak(i * 16));
    expect(Math.max(...values)).toBeGreaterThan(50);
    expect(values.filter((x) => x === 0).length).toBeGreaterThan(60);
    expect(values.every((x) => x >= 0 && x <= 100)).toBe(true);
  });
});
