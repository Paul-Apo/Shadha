import type { RiveAssets } from "./assets.js";

/** The part of the Rive runtime loader we use, injectable for tests. */
export interface RiveRuntimeLoader {
  setWasmUrl(url: string): void;
  setWasmFallbackUrl(url: string | null): void;
  awaitInstance(): Promise<unknown>;
}

export interface LoadRiveOptions {
  assets: RiveAssets;
  runtime: RiveRuntimeLoader;
  fetch?: typeof fetch;
  /** Give up (and keep the Motion camel) if loading takes longer than this. */
  timeoutMs?: number;
}

/** Every .riv file starts with these four bytes. */
const RIV_MAGIC = [0x52, 0x49, 0x56, 0x45]; // "RIVE"

export function isRivFile(bytes: ArrayBuffer): boolean {
  const head = new Uint8Array(bytes, 0, Math.min(4, bytes.byteLength));
  return head.length === 4 && RIV_MAGIC.every((b, i) => head[i] === b);
}

function withTimeout<T>(promise: Promise<T>, ms: number, what: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`${what} timed out after ${ms} ms`)), ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        clearTimeout(timer);
        reject(error instanceof Error ? error : new Error(String(error)));
      },
    );
  });
}

/**
 * Loads the self-hosted Rive WASM and the camel .riv. Resolves with the file's
 * bytes, or rejects if either is missing, broken or too slow, so the caller can
 * fall back to the Motion camel.
 */
export async function loadRiveCamel({
  assets,
  runtime,
  fetch: fetchImpl = globalThis.fetch,
  timeoutMs = 8000,
}: LoadRiveOptions): Promise<ArrayBuffer> {
  runtime.setWasmUrl(assets.wasm);
  // No CDN fallback: a kiosk without internet must never wait on one.
  runtime.setWasmFallbackUrl(null);

  const file = withTimeout(
    fetchImpl(assets.riv).then(async (res) => {
      if (!res.ok) throw new Error(`camel.riv: HTTP ${res.status}`);
      const bytes = await res.arrayBuffer();
      if (!isRivFile(bytes)) throw new Error("camel.riv is not a Rive file");
      return bytes;
    }),
    timeoutMs,
    "camel.riv",
  );
  const wasm = withTimeout(runtime.awaitInstance(), timeoutMs, "Rive runtime");
  const [bytes] = await Promise.all([file, wasm]);
  return bytes;
}
