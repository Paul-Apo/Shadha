import { describe, expect, it, vi } from "vitest";
import { isRivFile, loadRiveCamel, type RiveRuntimeLoader } from "./load.js";

const assets = { riv: "/camel/camel.riv", wasm: "/camel/rive.wasm" };
const rivBytes = () => new Uint8Array([0x52, 0x49, 0x56, 0x45, 7, 0, 1]).buffer;

function runtime(instance: Promise<unknown> = Promise.resolve({})): RiveRuntimeLoader {
  return {
    setWasmUrl: vi.fn(),
    setWasmFallbackUrl: vi.fn(),
    awaitInstance: () => instance,
  };
}

const respond = (body: ArrayBuffer, status = 200) =>
  vi.fn(async () => new Response(body, { status })) as unknown as typeof fetch;

describe("isRivFile", () => {
  it("recognises the RIVE header", () => {
    expect(isRivFile(rivBytes())).toBe(true);
    expect(isRivFile(new TextEncoder().encode("<!DOCTYPE html>").buffer)).toBe(false);
    expect(isRivFile(new ArrayBuffer(2))).toBe(false);
  });
});

describe("loadRiveCamel", () => {
  it("self-hosts the WASM with no CDN fallback and returns the file", async () => {
    const rt = runtime();
    const fetchImpl = respond(rivBytes());
    const bytes = await loadRiveCamel({ assets, runtime: rt, fetch: fetchImpl });
    expect(rt.setWasmUrl).toHaveBeenCalledWith("/camel/rive.wasm");
    expect(rt.setWasmFallbackUrl).toHaveBeenCalledWith(null);
    expect(fetchImpl).toHaveBeenCalledWith("/camel/camel.riv");
    expect(isRivFile(bytes)).toBe(true);
  });

  it("fails when the .riv is missing", async () => {
    await expect(
      loadRiveCamel({ assets, runtime: runtime(), fetch: respond(new ArrayBuffer(0), 404) }),
    ).rejects.toThrow(/404/);
  });

  it("fails when the server answers with something that is not a .riv", async () => {
    const html = new TextEncoder().encode("<html>not found</html>").buffer;
    await expect(
      loadRiveCamel({ assets, runtime: runtime(), fetch: respond(html) }),
    ).rejects.toThrow(/not a Rive file/);
  });

  it("fails when the WASM does not load", async () => {
    await expect(
      loadRiveCamel({
        assets,
        runtime: runtime(Promise.reject(new Error("wasm 404"))),
        fetch: respond(rivBytes()),
      }),
    ).rejects.toThrow(/wasm 404/);
  });

  it("gives up after the timeout", async () => {
    vi.useFakeTimers();
    try {
      const pending = loadRiveCamel({
        assets,
        runtime: runtime(new Promise(() => {})),
        fetch: respond(rivBytes()),
        timeoutMs: 500,
      });
      const check = expect(pending).rejects.toThrow(/timed out/);
      await vi.advanceTimersByTimeAsync(600);
      await check;
    } finally {
      vi.useRealTimers();
    }
  });
});
