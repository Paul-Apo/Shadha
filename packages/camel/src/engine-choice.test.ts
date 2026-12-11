import { describe, expect, it } from "vitest";
import { resolveEngine } from "./engine-choice.js";

describe("resolveEngine", () => {
  it("uses motion by default and until the Rive camel exists", () => {
    expect(resolveEngine(undefined)).toBe("motion");
    expect(resolveEngine("motion")).toBe("motion");
    expect(resolveEngine("rive")).toBe("motion");
    expect(resolveEngine("nonsense")).toBe("motion");
  });
});
