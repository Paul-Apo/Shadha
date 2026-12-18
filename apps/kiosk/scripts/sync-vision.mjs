// Copies the face detector's WebAssembly runtime from @mediapipe/tasks-vision into public/vision/wasm,
// so the kiosk serves it itself (no CDN). The files are too large to commit, so this runs before
// every dev server and build. The face model (public/vision/models) is small and committed.
import { copyFile, mkdir, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const source = join(dirname(require.resolve("@mediapipe/tasks-vision/vision_wasm_internal.js")));
const target = join(here, "..", "public", "vision", "wasm");

await mkdir(target, { recursive: true });
for (const name of ["vision_wasm_internal.js", "vision_wasm_internal.wasm"]) {
  const from = join(source, name);
  const to = join(target, name);
  const [a, b] = await Promise.all([stat(from), stat(to).catch(() => null)]);
  if (b && b.size === a.size && b.mtimeMs >= a.mtimeMs) continue;
  await copyFile(from, to);
}
