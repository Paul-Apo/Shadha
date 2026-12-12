// A small software renderer for checking the camel without a browser or GPU: draws the model from
// an orthographic view, optionally posed through its skeleton, with the joints marked.
//
//   node scripts/model/render.mjs <model.glb> <out.png> [view] [pose.json] [--joints] [--half=0.25 --at=x,y]
//
// view: side | front | top | three. pose.json: { "<bone>": [x°, y°, z°], ... }, rotations in each
// bone's local frame (x pitches the head and jaw, y turns, z tilts).

import { readFileSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import sharp from "sharp";
import { Euler, Matrix4, Vector3 } from "three";
import { BONES } from "./skeleton.mjs";

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith("--")));
const [file, out, view = "side", poseFile] = args.filter((a) => !a.startsWith("--"));
const pose = poseFile ? JSON.parse(readFileSync(poseFile, "utf8")) : {};

const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).read(file);
const prim = doc.getRoot().listMeshes()[0].listPrimitives()[0];
const P = prim.getAttribute("POSITION").getArray();
const UV = prim.getAttribute("TEXCOORD_0").getArray();
const I = prim.getIndices().getArray();
const J = prim.getAttribute("JOINTS_0")?.getArray();
const W = prim.getAttribute("WEIGHTS_0")?.getArray();
const TS = 1024;
const { data: T } = await sharp(Buffer.from(prim.getMaterial().getBaseColorTexture().getImage()))
  .resize(TS, TS)
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

// Bone world matrices for the pose, then skinning matrices (world × inverse bind).
const world = new Map();
const skinMats = BONES.map((bone) => {
  const parent = bone.parent ? BONES.find((b) => b.name === bone.parent) : null;
  const local = parent
    ? new Vector3(...bone.head).sub(new Vector3(...parent.head))
    : new Vector3(...bone.head);
  const r = (pose[bone.name] ?? [0, 0, 0]).map((d) => (d * Math.PI) / 180);
  const m = new Matrix4()
    .makeTranslation(local)
    .multiply(new Matrix4().makeRotationFromEuler(new Euler(...r)));
  const w = parent ? world.get(parent.name).clone().multiply(m) : m;
  world.set(bone.name, w);
  return w
    .clone()
    .multiply(new Matrix4().makeTranslation(-bone.head[0], -bone.head[1], -bone.head[2]));
});

const count = P.length / 3;
const posed = new Float32Array(P.length);
const v = new Vector3();
const acc = new Vector3();
for (let i = 0; i < count; i++) {
  if (!J) {
    posed.set(P.subarray(i * 3, i * 3 + 3), i * 3);
    continue;
  }
  acc.set(0, 0, 0);
  for (let k = 0; k < 4; k++) {
    const w = W[i * 4 + k];
    if (!w) continue;
    v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2])
      .applyMatrix4(skinMats[J[i * 4 + k]])
      .multiplyScalar(w);
    acc.add(v);
  }
  posed[i * 3] = acc.x;
  posed[i * 3 + 1] = acc.y;
  posed[i * 3 + 2] = acc.z;
}

const N = 900;
// --half=0.25 --at=x,y zooms in on a point of the projected view.
const opt = (name, fallback) => {
  const hit = [...flags].find((f) => f.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
};
const E = Number(opt("half", "1.05"));
const [CX, CY] = opt("at", "0,0").split(",").map(Number);
const project = {
  front: (x, y, z) => [x, y, z],
  side: (x, y, z) => [-z, y, x],
  top: (x, y, z) => [x, -z, y],
  three: (x, y, z) => {
    const a = Math.PI / 4;
    const X = x * Math.cos(a) - z * Math.sin(a);
    const Z = x * Math.sin(a) + z * Math.cos(a);
    const b = 0.3;
    return [X, y * Math.cos(b) - Z * Math.sin(b), y * Math.sin(b) + Z * Math.cos(b)];
  },
}[view];
const sx = (x) => ((x - CX) / E / 2 + 0.5) * N;
const sy = (y) => (0.5 - (y - CY) / E / 2) * N;

const img = Buffer.alloc(N * N * 3);
for (let i = 0; i < N * N; i++) img.set([233, 223, 201], i * 3);
const zb = new Float32Array(N * N).fill(-Infinity);
const light = new Vector3(0.4, 0.6, 0.7).normalize();
const pt = (i) => project(posed[i * 3], posed[i * 3 + 1], posed[i * 3 + 2]);
for (let t = 0; t < I.length; t += 3) {
  const [a, b, c] = [I[t], I[t + 1], I[t + 2]];
  const A = pt(a),
    B = pt(b),
    C = pt(c);
  const n = new Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2])
    .cross(new Vector3(C[0] - A[0], C[1] - A[1], C[2] - A[2]))
    .normalize();
  if (n.z < 0) n.negate();
  const shade = 0.45 + 0.65 * Math.max(0, n.dot(light));
  const u = (UV[a * 2] + UV[b * 2] + UV[c * 2]) / 3;
  const w = (UV[a * 2 + 1] + UV[b * 2 + 1] + UV[c * 2 + 1]) / 3;
  const tx = Math.min(TS - 1, Math.max(0, Math.floor((u - Math.floor(u)) * TS)));
  const ty = Math.min(TS - 1, Math.max(0, Math.floor((w - Math.floor(w)) * TS)));
  const ti = (ty * TS + tx) * 3;
  const col = [0, 1, 2].map((k) => Math.min(255, T[ti + k] * shade));
  const [x0, y0, x1, y1, x2, y2] = [sx(A[0]), sy(A[1]), sx(B[0]), sy(B[1]), sx(C[0]), sy(C[1])];
  const den = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2);
  if (Math.abs(den) < 1e-12) continue;
  const minx = Math.max(0, Math.floor(Math.min(x0, x1, x2)));
  const maxx = Math.min(N - 1, Math.ceil(Math.max(x0, x1, x2)));
  const miny = Math.max(0, Math.floor(Math.min(y0, y1, y2)));
  const maxy = Math.min(N - 1, Math.ceil(Math.max(y0, y1, y2)));
  for (let py = miny; py <= maxy; py++)
    for (let px = minx; px <= maxx; px++) {
      const qx = px + 0.5,
        qy = py + 0.5;
      const l0 = ((y1 - y2) * (qx - x2) + (x2 - x1) * (qy - y2)) / den;
      const l1 = ((y2 - y0) * (qx - x2) + (x0 - x2) * (qy - y2)) / den;
      const l2 = 1 - l0 - l1;
      if (l0 < -1e-4 || l1 < -1e-4 || l2 < -1e-4) continue;
      const z = l0 * A[2] + l1 * B[2] + l2 * C[2];
      const k = py * N + px;
      if (z > zb[k]) {
        zb[k] = z;
        img.set(col, k * 3);
      }
    }
}

if (flags.has("--joints")) {
  for (const bone of BONES) {
    const p = new Vector3().setFromMatrixPosition(world.get(bone.name));
    const [X, Y] = project(p.x, p.y, p.z);
    const cx = Math.round(sx(X)),
      cy = Math.round(sy(Y));
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const x = cx + dx,
          y = cy + dy;
        if (x >= 0 && y >= 0 && x < N && y < N && dx * dx + dy * dy <= 16)
          img.set([20, 90, 200], (y * N + x) * 3);
      }
  }
}
await sharp(img, { raw: { width: N, height: N, channels: 3 } })
  .png()
  .toFile(out);
