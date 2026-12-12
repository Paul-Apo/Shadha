import { describe, expect, it } from "vitest";
import { resolveEngine } from "./engine-choice.js";

describe("resolveEngine", () => {
  it("uses motion by default", () => {
    expect(resolveEngine(undefined)).toBe("motion");
    expect(resolveEngine("")).toBe("motion");
    expect(resolveEngine("motion")).toBe("motion");
    expect(resolveEngine("nonsense")).toBe("motion");
  });

  it("uses rive only when asked for", () => {
    expect(resolveEngine("rive")).toBe("rive");
    expect(resolveEngine(" Rive ")).toBe("rive");
  });
});
