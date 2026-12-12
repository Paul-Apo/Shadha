import { describe, expect, it } from "vitest";
import { textDirection } from "./text-direction";

describe("textDirection", () => {
  it.each([
    ["WhatsApp (sample)", "ltr"],
    ["+971500000000", "ltr"],
    ["واتساب", "rtl"],
    ["Instagram إنستغرام", "rtl"],
  ])("%s runs %s", (text, dir) => {
    expect(textDirection(text)).toBe(dir);
  });
});
