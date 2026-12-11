import type { Emotion } from "@shada/shared";
import { CAMEL_PARTS, type CamelPart } from "../parts.js";

/**
 * One part's offset from the drawn artwork, in viewBox units and degrees.
 * Positive rotation is clockwise on screen; the camel faces the viewer's left, so
 * a positive head rotation lifts the muzzle and a negative jaw rotation opens the mouth.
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
  "jaw",
  "lower-lip",
  "upper-lip-left",
  "upper-lip-right",
] as const satisfies readonly CamelPart[];

/**
 * Each emotion's pose. `dir` is 1 for left-to-right screens and -1 for right-to-left,
 * so "toward the product" leans the right way.
 */
export function emotionPose(emotion: Emotion, dir: 1 | -1): PosePatch {
  switch (emotion) {
    case "idle":
      return {};
    case "happy":
      return {
        head: { r: 5 },
        "neck-upper": { r: 1 },
        "eye-left": { sy: 0.82 },
        "eye-right": { sy: 0.82 },
        "eyelid-left": { y: 1.5 },
        "eyelid-right": { y: 2.5 },
        "brow-left": { y: -1 },
        "brow-right": { y: -1.5 },
        "upper-lip-left": { r: 4, y: -1 },
        "upper-lip-right": { r: -6, y: -1.5 },
        "lower-lip": { r: -3 },
        "ear-left": { r: -4 },
        "ear-right": { r: -5 },
      };
    case "laugh":
      return {
        head: { r: 11 },
        "neck-upper": { r: 3 },
        "neck-lower": { r: 1 },
        jaw: { r: -9 },
        "lower-lip": { r: 2, y: 2 },
        "upper-lip-left": { r: 7, y: -2 },
        "upper-lip-right": { r: -7, y: -2 },
        "eye-left": { sy: 0.6 },
        "eye-right": { sy: 0.6 },
        "eyelid-left": { y: 3 },
        "eyelid-right": { y: 5 },
        "ear-left": { r: 6 },
        "ear-right": { r: 8 },
      };
    case "excited":
      return {
        head: { r: 4 },
        "eye-left": { sy: 1.08 },
        "eye-right": { sy: 1.08 },
        "eyelid-left": { y: -1.5 },
        "eyelid-right": { y: -2 },
        "brow-left": { y: -3 },
        "brow-right": { y: -4 },
        "ear-left": { r: -14 },
        "ear-right": { r: -16 },
        "upper-lip-right": { r: -4 },
      };
    case "curious":
      return {
        "neck-lower": { r: 2.5 * dir },
        "neck-upper": { r: 1.5 * dir },
        head: { r: -7 },
        "ear-right": { r: -18 },
        "ear-left": { r: 7 },
        "brow-left": { y: -3 },
        "brow-right": { y: -5 },
        "eyelid-right": { y: -2 },
        "pupil-left": { x: 2.5 * dir },
        "pupil-right": { x: 3.5 * dir, y: -0.5 },
      };
    case "serious":
      return {
        head: { r: -2 },
        "ear-left": { r: 8 },
        "ear-right": { r: 9 },
        "eyelid-left": { y: 1 },
        "eyelid-right": { y: 1.5 },
        "brow-right": { y: 0.5 },
      };
    case "thinking":
      return {
        head: { r: 3 },
        "neck-upper": { r: -1 },
        "pupil-left": { x: 1.5, y: -2.5 },
        "pupil-right": { x: 2.5, y: -4 },
        "eyelid-right": { y: -1 },
        "brow-right": { y: -3 },
        "brow-left": { y: -1.5 },
        "ear-left": { r: 3 },
      };
  }
}

/** Listening overrides the ears of any emotion: perked and forward, with a small tilt. */
export const LISTENING_EARS: PosePatch = {
  "ear-left": { r: -15 },
  "ear-right": { r: -20 },
};
export const LISTENING_TILT: PosePatch = {
  head: { r: -4 },
  "brow-right": { y: -2 },
};
