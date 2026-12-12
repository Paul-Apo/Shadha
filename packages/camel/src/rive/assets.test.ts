import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { RIVE_ASSETS } from "./assets.js";

const sha = (path: string | URL) => createHash("sha256").update(readFileSync(path)).digest("hex");

describe("self-hosted Rive assets", () => {
  it("serves the files from the kiosk, not a CDN", () => {
    expect(RIVE_ASSETS.riv).toMatch(/^\/camel\//);
    expect(RIVE_ASSETS.wasm).toMatch(/^\/camel\//);
  });

  it("ships the WASM of the installed runtime (run `pnpm --filter @shada/camel sync:rive` if not)", () => {
    const require = createRequire(import.meta.url);
    const reactCanvas = dirname(require.resolve("@rive-app/react-canvas/package.json"));
    const canvas = dirname(
      createRequire(join(reactCanvas, "package.json")).resolve("@rive-app/canvas/package.json"),
    );
    const served = new URL(`../../../../apps/kiosk/public${RIVE_ASSETS.wasm}`, import.meta.url);
    expect(sha(served)).toBe(sha(join(canvas, "rive.wasm")));
  });
});
