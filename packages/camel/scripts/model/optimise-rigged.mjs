/**
 * Compresses the camel rigged in Blender (scripts/blender) for the kiosk: textures to WebP, geometry
 * with meshopt. Writes camel.glb (2048 px textures) and camel-lite.glb (512 px).
 *
 *   node scripts/model/optimise-rigged.mjs <camel-rigged.glb> <out-dir>
 *
 * No weld: the lips are cut apart on purpose, and welding would close them again.
 */
import { mkdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, textureCompress } from "@gltf-transform/functions";
import { MeshoptEncoder } from "meshoptimizer";
import sharp from "sharp";

const [input, outDir] = process.argv.slice(2);
if (!input || !outDir) {
  console.error("usage: optimise-rigged.mjs <camel-rigged.glb> <out-dir>");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });

for (const variant of [
  { file: "camel.glb", texture: 2048 },
  { file: "camel-lite.glb", texture: 512 },
]) {
  const doc = await io.read(input);
  await doc.transform(
    dedup(),
    prune(),
    textureCompress({
      encoder: sharp,
      targetFormat: "webp",
      resize: [variant.texture, variant.texture],
      quality: 82,
    }),
    meshopt({ encoder: MeshoptEncoder, level: "medium" }),
  );
  const out = join(outDir, variant.file);
  await io.write(out, doc);
  console.log(`${variant.file}: ${(statSync(out).size / 1e6).toFixed(1)} MB`);
}
