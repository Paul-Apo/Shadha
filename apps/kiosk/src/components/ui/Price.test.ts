import { describe, expect, it } from "vitest";
import { formatAed } from "./Price";

describe("formatAed", () => {
  it("uses Western digits by default, in both languages", () => {
    expect(formatAed(85, "en", false)).toBe("85");
    expect(formatAed(85, "ar", false)).toBe("85");
    expect(formatAed(1250.5, "ar", false)).toBe("1,250.5");
  });

  it("switches Arabic screens to Arabic-Indic digits when configured", () => {
    expect(formatAed(85, "ar", true)).toBe("٨٥");
    expect(formatAed(85, "en", true)).toBe("85");
  });
});
