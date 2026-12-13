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

  it("uses the 3D camel when asked for, or by default once its model is configured", () => {
    expect(resolveEngine("three")).toBe("three");
    expect(resolveEngine(undefined, "https://example.com/models/camel.glb")).toBe("three");
    expect(resolveEngine("motion", "https://example.com/models/camel.glb")).toBe("motion");
    expect(resolveEngine(undefined, " ")).toBe("motion");
  });
});
