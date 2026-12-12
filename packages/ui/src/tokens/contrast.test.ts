import { describe, expect, it } from "vitest";
import { AA_MINIMUM, contrastRatio } from "./contrast.js";
import { CONTRAST_PAIRS, PALETTE_IDS, PALETTES } from "./palette.js";

describe("contrast", () => {
  it("matches known WCAG values", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 5);
    expect(contrastRatio("#777777", "#FFFFFF")).toBeCloseTo(4.48, 2);
  });

  for (const id of PALETTE_IDS) {
    describe(`${id} palette`, () => {
      for (const pair of CONTRAST_PAIRS) {
        const ratio = contrastRatio(PALETTES[id][pair.text], PALETTES[id][pair.on]);
        it(`${pair.text} on ${pair.on} (${pair.use}) is ${ratio.toFixed(2)}:1`, () => {
          expect(ratio).toBeGreaterThanOrEqual(AA_MINIMUM[pair.use]);
        });
      }
    });
  }

  it("keeps gold below text contrast, so it can only ever be a hairline", () => {
    for (const id of PALETTE_IDS) {
      expect(contrastRatio(PALETTES[id].gold, PALETTES[id].canvas)).toBeLessThan(AA_MINIMUM.text);
    }
  });
});
