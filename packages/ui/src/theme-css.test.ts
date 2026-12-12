import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { themeCss } from "./theme-css.js";
import { PRESETS, TYPE_SCALE, TYPE_STYLES } from "./tokens/type.js";

describe("theme.css", () => {
  it("is up to date with the tokens (run `pnpm --filter @shada/ui gen:css`)", () => {
    const onDisk = readFileSync(new URL("../theme.css", import.meta.url), "utf8");
    expect(onDisk).toBe(themeCss());
  });

  it("defines a type utility for every named style", () => {
    const css = themeCss();
    for (const style of TYPE_STYLES) expect(css).toContain(`@utility type-${style} {`);
  });

  it("never sets kiosk text under 28 px, so it reads from 2–3 m", () => {
    for (const style of TYPE_STYLES) expect(TYPE_SCALE.kiosk[style][0]).toBeGreaterThanOrEqual(28);
  });

  it("keeps each preset's scale in order from display down to body", () => {
    for (const preset of PRESETS) {
      const size = (style: (typeof TYPE_STYLES)[number]) => TYPE_SCALE[preset][style][0];
      expect(size("display")).toBeGreaterThan(size("h1"));
      expect(size("h1")).toBeGreaterThan(size("h2"));
      expect(size("h2")).toBeGreaterThan(size("h3"));
      expect(size("h3")).toBeGreaterThan(size("body"));
      expect(size("body")).toBeGreaterThanOrEqual(size("caption"));
    }
  });

  it("never tracks Arabic", () => {
    expect(themeCss().match(/&:lang\(ar\) \{[^}]*letter-spacing: 0;/g)).toHaveLength(
      TYPE_STYLES.length,
    );
  });
});
