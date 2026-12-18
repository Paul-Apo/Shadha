import { afterEach, describe, expect, it, vi } from "vitest";
import { isRuntimeInfo, quietly } from "./detector";

describe("quietly", () => {
  afterEach(() => vi.restoreAllMocks());

  it("drops the detector runtime's info lines but keeps real errors", () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    quietly(() => {
      console.error("INFO: Created TensorFlow Lite XNNPACK delegate for CPU.");
      console.error("Model failed to load");
    });
    expect(error).toHaveBeenCalledTimes(1);
    expect(error).toHaveBeenCalledWith("Model failed to load");
  });

  it("restores console.error afterwards, even when the call throws or is async", async () => {
    const original = console.error;
    expect(() =>
      quietly(() => {
        throw new Error("boom");
      }),
    ).toThrow("boom");
    expect(console.error).toBe(original);
    await quietly(() => Promise.resolve(1));
    expect(console.error).toBe(original);
  });

  it("recognises only runtime info lines", () => {
    expect(isRuntimeInfo("INFO: Created TensorFlow Lite XNNPACK delegate for CPU.")).toBe(true);
    expect(isRuntimeInfo("I0000 00:00:1 gl_context.cc:369] GL version")).toBe(true);
    expect(isRuntimeInfo("Error: camera failed")).toBe(false);
  });
});
