// Builds the kiosk's 3D camel from the source model: simplifies the mesh, adds the skeleton and its
// skin weights, shrinks the textures and compresses the result.
//
//   node scripts/model/build-camel.mjs <source.glb> <out-dir>
//
// Writes camel.glb (the kiosk model) and camel-lite.glb (a small fallback for slow loads). Model
// files are not committed: they are uploaded to storage and loaded from NEXT_PUBLIC_CAMEL_MODEL_URL.

import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, simplify, textureCompress, weld } from "@gltf-transform/functions";
import { MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";
import sharp from "sharp";
import { BONES, lipY } from "./skeleton.mjs";

const JAW_Z = BONES.find((b) => b.name === "jaw").head[2];
const EAR_Y = BONES.find((b) => b.name === "ear.L").head[1];
const BELLY_Y = -0.06;

const VARIANTS = [
  { file: "camel.glb", ratio: 0.16, texture: 2048 },
  { file: "camel-lite.glb", ratio: 0.045, texture: 512 },
];

const [source, outDir] = process.argv.slice(2);
if (!source || !outDir) {
  console.error("Usage: node scripts/model/build-camel.mjs <source.glb> <out-dir>");
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });

await MeshoptEncoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder });

for (const variant of VARIANTS) {
  const doc = await io.read(source);
  await doc.transform(
    dedup(),
    weld(),
    simplify({ simplifier: MeshoptSimplifier, ratio: variant.ratio, error: 0.001 }),
    prune(),
  );
  addSkeleton(doc);
  // An uncompressed copy for scripts/model/render.mjs to pose and check.
  if (process.env.CAMEL_DEBUG)
    await io.write(join(outDir, variant.file.replace(".glb", "-raw.glb")), doc);
  await doc.transform(
    textureCompress({
      encoder: sharp,
      targetFormat: "webp",
      resize: [variant.texture, variant.texture],
      quality: 88,
    }),
    meshopt({ encoder: MeshoptEncoder, level: "medium" }),
  );
  const out = join(outDir, variant.file);
  await io.write(out, doc);
  console.log(`${out}: ${triangles(doc).toLocaleString()} triangles`);
}

function triangles(doc) {
  return doc
    .getRoot()
    .listMeshes()
    .flatMap((m) => m.listPrimitives())
    .reduce((n, p) => n + (p.getIndices()?.getCount() ?? 0) / 3, 0);
}

/** Adds the joints, the skin and per-vertex weights to the model's single mesh. */
function addSkeleton(doc) {
  const root = doc.getRoot();
  const buffer = root.listBuffers()[0];
  const scene = root.listScenes()[0];
  const meshNode = root.listNodes().find((n) => n.getMesh());
  meshNode.setName("camel");
  const prim = meshNode.getMesh().listPrimitives()[0];

  const nodes = new Map();
  for (const bone of BONES) {
    const parent = bone.parent ? BONES.find((b) => b.name === bone.parent) : null;
    const local = parent ? sub(bone.head, parent.head) : bone.head;
    const node = doc.createNode(bone.name).setTranslation(local);
    if (parent) nodes.get(parent.name).addChild(node);
    else scene.addChild(node);
    nodes.set(bone.name, node);
  }

  const skin = doc.createSkin("camel");
  const ibm = new Float32Array(BONES.length * 16);
  BONES.forEach((bone, i) => {
    skin.addJoint(nodes.get(bone.name));
    // The rest pose has no rotation, so each inverse bind matrix is a translation back to the origin.
    ibm.set(
      [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -bone.head[0], -bone.head[1], -bone.head[2], 1],
      i * 16,
    );
  });
  skin.setSkeleton(nodes.get("root"));
  skin.setInverseBindMatrices(
    doc.createAccessor("inverseBind").setType("MAT4").setArray(ibm).setBuffer(buffer),
  );
  meshNode.setSkin(skin);

  const positions = prim.getAttribute("POSITION").getArray();
  const { joints, weights } = skinWeights(positions, prim.getIndices().getArray());
  prim.setAttribute(
    "JOINTS_0",
    doc.createAccessor("joints").setType("VEC4").setArray(joints).setBuffer(buffer),
  );
  prim.setAttribute(
    "WEIGHTS_0",
    doc.createAccessor("weights").setType("VEC4").setArray(weights).setBuffer(buffer),
  );
}

/**
 * Weights each vertex by its distance to every bone, within masks that keep legs, ears, the jaw and
 * the tail from pulling on the body, then smooths the result across the surface so joints bend
 * softly. Vertices at the same position (UV seams) always get the same weights, so seams never open.
 */
function skinWeights(positions, indices) {
  const count = positions.length / 3;
  const B = BONES.length;

  // Group vertices that share a position.
  const keyOf = (i) =>
    `${positions[i * 3].toFixed(5)},${positions[i * 3 + 1].toFixed(5)},${positions[i * 3 + 2].toFixed(5)}`;
  const groupOf = new Int32Array(count);
  const groups = new Map();
  for (let i = 0; i < count; i++) {
    const key = keyOf(i);
    if (!groups.has(key)) groups.set(key, groups.size);
    groupOf[i] = groups.get(key);
  }
  const G = groups.size;
  const gpos = new Float32Array(G * 3);
  for (let i = 0; i < count; i++) gpos.set(positions.subarray(i * 3, i * 3 + 3), groupOf[i] * 3);

  const dense = new Float32Array(G * B);
  const score = new Float64Array(B);
  for (let g = 0; g < G; g++) {
    const p = [gpos[g * 3], gpos[g * 3 + 1], gpos[g * 3 + 2]];
    let best = -Infinity;
    for (let b = 0; b < B; b++) {
      const bone = BONES[b];
      score[b] = allowed(bone, p)
        ? -((segmentDistance(p, bone.head, bone.tail) / bone.reach) ** 2)
        : -Infinity;
      if (score[b] > best) best = score[b];
    }
    let sum = 0;
    for (let b = 0; b < B; b++) {
      const w = score[b] === -Infinity ? 0 : Math.exp(score[b] - best);
      dense[g * B + b] = w;
      sum += w;
    }
    for (let b = 0; b < B; b++) dense[g * B + b] /= sum;
  }

  // Neighbours over the surface, by position group.
  const neighbours = Array.from({ length: G }, () => new Set());
  for (let t = 0; t < indices.length; t += 3) {
    const a = groupOf[indices[t]],
      b = groupOf[indices[t + 1]],
      c = groupOf[indices[t + 2]];
    neighbours[a].add(b).add(c);
    neighbours[b].add(a).add(c);
    neighbours[c].add(a).add(b);
  }
  let current = smooth(dense, 6);

  // The chin is small next to the head, so distance alone gives the jaw too little of it: below the
  // lip line the jaw takes over, fading out over a few millimetres, then the edge is softened again.
  const jaw = BONES.findIndex((b) => b.name === "jaw");
  for (let g = 0; g < G; g++) {
    const [y, z] = [gpos[g * 3 + 1], gpos[g * 3 + 2]];
    const share = smoothstep(0, 0.012, lipY(z) - y) * smoothstep(JAW_Z - 0.02, JAW_Z + 0.03, z);
    if (!share) continue;
    for (let b = 0; b < B; b++) current[g * B + b] *= 1 - share;
    current[g * B + jaw] += share;
  }
  current = smooth(current, 2);

  function smooth(start, passes) {
    let current = start;
    for (let pass = 0; pass < passes; pass++) {
      const next = new Float32Array(G * B);
      for (let g = 0; g < G; g++) {
        const list = neighbours[g];
        for (let b = 0; b < B; b++) {
          let avg = 0;
          for (const n of list) avg += current[n * B + b];
          next[g * B + b] =
            0.5 * current[g * B + b] + 0.5 * (list.size ? avg / list.size : current[g * B + b]);
        }
      }
      current = next;
    }
    return current;
  }

  const joints = new Uint16Array(count * 4);
  const weights = new Float32Array(count * 4);
  const order = [...Array(B).keys()];
  for (let i = 0; i < count; i++) {
    const g = groupOf[i];
    const top = order
      .slice()
      .sort((a, b) => current[g * B + b] - current[g * B + a])
      .slice(0, 4);
    const total = top.reduce((s, b) => s + current[g * B + b], 0) || 1;
    top.forEach((b, k) => {
      joints[i * 4 + k] = b;
      weights[i * 4 + k] = current[g * B + b] / total;
    });
  }
  return { joints, weights };
}

/** Which bones may move this point at all. */
function allowed(bone, [x, y, z]) {
  const name = bone.name;
  if (!bone.reach) return false;
  if (bone.side) {
    if (x * bone.side < 0.02) return false;
    return y < bone.head[1] + 0.1;
  }
  if (name.startsWith("tail")) return Math.abs(x) < 0.07 && z < bone.head[2] + 0.04;
  if (name === "jaw") return y < lipY(z) && z > JAW_Z - 0.02;
  if (name.startsWith("ear")) return y > EAR_Y - 0.015 && x * Math.sign(bone.head[0]) > 0.04;
  // The body and neck never reach down the legs.
  return y > BELLY_Y || name.startsWith("neck") || name === "head";
}

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function sub(a, b) {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function segmentDistance(p, a, b) {
  const ab = sub(b, a);
  const ap = sub(p, a);
  const len = ab[0] ** 2 + ab[1] ** 2 + ab[2] ** 2;
  const t = len
    ? Math.max(0, Math.min(1, (ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / len))
    : 0;
  const d = [ap[0] - ab[0] * t, ap[1] - ab[1] * t, ap[2] - ab[2] * t];
  return Math.hypot(d[0], d[1], d[2]);
}
