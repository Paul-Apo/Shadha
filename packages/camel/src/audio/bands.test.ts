import { describe, expect, it } from "vitest";
import { bandBrightness } from "./bands.js";

/** A spectrum in dB with energy only near one frequency. */
function tone(hz: number, bins = 512, sampleRate = 48000): Float32Array {
  const out = new Float32Array(bins).fill(-140);
  const bin = Math.round(hz / (sampleRate / 2 / bins));
  out[bin] = -20;
  return out;
}

describe("bandBrightness", () => {
  it("is low for a deep sound and high for a bright one", () => {
    expect(bandBrightness(tone(300), 48000)).toBeLessThan(0.1);
    expect(bandBrightness(tone(4000), 48000)).toBeGreaterThan(0.9);
  });

  it("gives no answer for silence", () => {
    expect(bandBrightness(new Float32Array(512).fill(-Infinity), 48000)).toBeNull();
  });
});
