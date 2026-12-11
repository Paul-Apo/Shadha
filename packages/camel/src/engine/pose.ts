import type { Emotion } from "@shada/shared";
import { CAMEL_PARTS, type CamelPart } from "../parts.js";

/**
 * One part's offset from the drawn artwork, in viewBox units and degrees.
 * Positive rotation is clockwise on screen; the camel faces the viewer's left, so
 * a positive head rotation lifts the muzzle. The jaw opens by moving down (positive y).
 */
export interface Transform {
  x: number;
  y: number;
  r: number;
  sx: number;
  sy: number;
}

export type Pose = Record<CamelPart, Transform>;
export type PosePatch = Partial<Record<CamelPart, Partial<Transform>>>;

export const REST: Transform = { x: 0, y: 0, r: 0, sx: 1, sy: 1 };

export function restPose(): Pose {
  const pose = {} as Pose;
  for (const part of CAMEL_PARTS) pose[part] = { ...REST };
  return pose;
}

/** Sets channels from a patch (replacing them). */
export function setPose(pose: Pose, patch: PosePatch): Pose {
  for (const part of Object.keys(patch) as CamelPart[]) Object.assign(pose[part], patch[part]);
  return pose;
}

/** Adds a patch on top: offsets add, scales multiply. `weight` scales the patch. */
export function addPose(pose: Pose, patch: PosePatch, weight = 1): Pose {
  for (const part of Object.keys(patch) as CamelPart[]) {
    const p = patch[part];
    const t = pose[part];
    if (!p) continue;
    if (p.x) t.x += p.x * weight;
    if (p.y) t.y += p.y * weight;
    if (p.r) t.r += p.r * weight;
    if (p.sx !== undefined) t.sx *= 1 + (p.sx - 1) * weight;
    if (p.sy !== undefined) t.sy *= 1 + (p.sy - 1) * weight;
  }
  return pose;
}

/** Moves `from` toward `to` by `k` (0–1), in place. */
export function blendPose(from: Pose, to: Pose, k: number): Pose {
  for (const part of CAMEL_PARTS) {
    const a = from[part];
    const b = to[part];
    a.x += (b.x - a.x) * k;
    a.y += (b.y - a.y) * k;
    a.r += (b.r - a.r) * k;
    a.sx += (b.sx - a.sx) * k;
    a.sy += (b.sy - a.sy) * k;
  }
  return from;
}

export function copyPose(pose: Pose): Pose {
  const out = {} as Pose;
  for (const part of CAMEL_PARTS) out[part] = { ...pose[part] };
  return out;
}

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * An SVG transform that moves, turns and scales a part. Each part's group carries its pivot as
 * CSS transform-origin (with transform-box: view-box), which browsers apply to this attribute too,
 * so rotation and scale happen around the joint.
 */
export function toSvgTransform(t: Transform): string {
  if (t.x === 0 && t.y === 0 && t.r === 0 && t.sx === 1 && t.sy === 1) return "";
  const s = (n: number) => Math.round(n * 1000) / 1000;
  return `translate(${round(t.x)} ${round(t.y)}) rotate(${round(t.r)}) scale(${s(t.sx)} ${s(t.sy)})`;
}

/** Mouth parts: closed while talking, so the voice alone opens them. */
export const MOUTH_PARTS = [
  "mouth",
  "jaw",
  "lower-lip",
  "upper-lip-left",
  "upper-lip-right",
] as const satisfies readonly CamelPart[];

/**
 * Ears in one number: positive perks both ears up and forward, negative eases them back.
 * The two ears point opposite ways, so they turn in opposite directions.
 */
export function ears(left: number, right = left): PosePatch {
  return { "ear-left": { r: left }, "ear-right": { r: -right } };
}

/** The upper lip's two halves turn up at the outer ends: a camel's smile. */
function smile(amount: number): PosePatch {
  return {
    "upper-lip-left": { r: amount, y: -amount * 0.3 },
    "upper-lip-right": { r: -amount, y: -amount * 0.3 },
  };
}

/**
 * Each emotion's pose. Lids move in viewBox units (positive closes the upper lid; negative
 * raises the lower lid). `dir` is 1 for left-to-right screens and -1 for right-to-left,
 * so "toward the product" leans the right way.
 */
export function emotionPose(emotion: Emotion, dir: 1 | -1): PosePatch {
  switch (emotion) {
    case "idle":
      return {};
    case "happy":
      return {
        head: { r: 4 },
        "lowerlid-left": { y: -8 },
        "lowerlid-right": { y: -9 },
        "brow-left": { y: -4 },
        "brow-right": { y: -4 },
        "lower-lip": { y: -1, sx: 1.04 },
        ...smile(6),
        ...ears(6),
      };
    case "laugh":
      return {
        head: { r: 9 },
        "neck-upper": { r: 2 },
        // Eyes squeezed shut into happy arcs.
        "eyelid-left": { y: 27 },
        "eyelid-right": { y: 30 },
        "lowerlid-left": { y: -9 },
        "lowerlid-right": { y: -10 },
        "brow-left": { y: -4 },
        "brow-right": { y: -4 },
        jaw: { y: 13 },
        mouth: { sy: 1.25 },
        ...smile(5),
        ...ears(-6),
      };
    case "excited":
      return {
        head: { r: 3 },
        "eyelid-left": { y: -5 },
        "eyelid-right": { y: -5 },
        "brow-left": { y: -6 },
        "brow-right": { y: -6 },
        jaw: { y: 5 },
        ...smile(4),
        ...ears(16),
      };
    case "curious":
      return {
        "neck-lower": { r: 2.5 * dir },
        "neck-upper": { r: 1.5 * dir },
        head: { r: -6 },
        "eyelid-right": { y: -4 },
        "brow-left": { y: -2 },
        "brow-right": { y: -7, r: 4 },
        "pupil-left": { x: 4 * dir },
        "pupil-right": { x: 4.5 * dir },
        ...ears(-5, 18),
      };
    case "serious":
      // Calm and kind: lids a little lower, the inner brows lifted, ears eased back. Never a frown.
      return {
        head: { r: -2 },
        "eyelid-left": { y: 5 },
        "eyelid-right": { y: 5 },
        "brow-left": { r: -5 },
        "brow-right": { r: 5 },
        "lower-lip": { y: -1 },
        ...ears(-8),
      };
    case "thinking":
      return {
        head: { r: 3 },
        "eyelid-left": { y: -3 },
        "eyelid-right": { y: -3 },
        "pupil-left": { x: -3, y: -5 },
        "pupil-right": { x: -3.5, y: -5 },
        "brow-left": { y: -5 },
        "brow-right": { y: -1, r: -4 },
        "lower-lip": { x: -3 },
        ...ears(4, 0),
      };
  }
}

/** Listening overrides the ears of any emotion: perked and forward, with a small tilt. */
export const LISTENING_EARS: PosePatch = ears(18, 20);
export const LISTENING_TILT: PosePatch = {
  head: { r: -4 },
  "brow-right": { y: -3 },
};
