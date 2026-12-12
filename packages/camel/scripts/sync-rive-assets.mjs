// Copies the Rive runtime's WASM (and assets/camel.riv, once it has been published)
// into the kiosk's public folder, so the Rive camel is self-hosted and works offline.
// Run after changing the @rive-app/react-canvas version or the .riv.
import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const reactCanvas = dirname(require.resolve("@rive-app/react-canvas/package.json"));
const canvas = dirname(
  createRequire(join(reactCanvas, "package.json")).resolve("@rive-app/canvas/package.json"),
);

const out = new URL("../../../apps/kiosk/public/camel/", import.meta.url);
mkdirSync(out, { recursive: true });

copyFileSync(join(canvas, "rive.wasm"), new URL("rive.wasm", out));
console.log("Copied rive.wasm");

const riv = new URL("../assets/camel.riv", import.meta.url);
if (existsSync(riv)) {
  copyFileSync(riv, new URL("camel.riv", out));
  console.log("Copied camel.riv");
} else {
  console.log(
    "No assets/camel.riv yet (publish it with the Rive CLI); the kiosk falls back to the Motion camel.",
  );
}
