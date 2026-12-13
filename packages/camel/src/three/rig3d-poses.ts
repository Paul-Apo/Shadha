import type { Emotion } from "@shada/shared";

/**
 * The 3D camel's animated bones (names as rigged in scripts/blender/skeleton.py). Rotations are in
 * the model's axes, in degrees: x pitches (positive tips a bone forward and down: the head nods,
 * the jaw opens, the ears point forward), y turns (positive turns towards the camel's left, +x),
 * z rolls.
 */
export const BONE_NAMES = [
  "spine1",
  "spine2",
  "neck0",
  "neck1",
  "neck2",
  "neck3",
  "neck4",
  "head",
  "jaw",
  "ear.L.0",
  "ear.L.1",
  "ear.R.0",
  "ear.R.1",
  "tail0",
  "tail1",
  "tail2",
  "front.upper.L",
  "front.lower.L",
  "front.foot.L",
  "front.upper.R",
  "front.lower.R",
  "front.foot.R",
  "hind.upper.L",
  "hind.lower.L",
  "hind.upper.R",
  "hind.lower.R",
] as const;
export type BoneName = (typeof BONE_NAMES)[number];

/** Shape keys on the camel (lips) and its eyelids, 0..1 (chew also runs negative, the other way). */
export const MORPH_NAMES = [
  "mouth_open",
  "lips_wide",
  "upper_lip_lift",
  "lip_wobble_left",
  "lip_wobble_right",
  "chew",
  "blink",
  "half_closed",
  "happy_squint",
] as const;
export type MorphName = (typeof MORPH_NAMES)[number];

/** What the stage around the camel does: camera, light, sand. */
export const STAGE_KEYS = ["push", "keyLight", "cool", "catchlight"] as const;
export type StageKey = (typeof STAGE_KEYS)[number];

export type Rotation = [number, number, number];
export interface Pose3d {
  bones: Record<BoneName, Rotation>;
  morphs: Record<MorphName, number>;
  /**
   * push: camera dolly (+ in, - out, about 0.05 is a clear move); keyLight: extra key light
   * (0.05 = +5%); cool: how much cooler the light is (0..1); catchlight: eye shine (1 normal).
   */
  stage: Record<StageKey, number>;
  /** How far the whole camel is lifted, and shifted sideways, in model units (it is ~1.6 tall). */
  lift: number;
  shift: number;
  /** A small camera shake, in model units. */
  shake: [number, number];
  /** Increases by one for each sand-dust puff at the front feet. */
  dust: number;
}

export interface Patch {
  bones?: Partial<Record<BoneName, Partial<Rotation>>>;
  morphs?: Partial<Record<MorphName, number>>;
  stage?: Partial<Record<StageKey, number>>;
}

export function zeroPose(): Pose3d {
  return {
    bones: Object.fromEntries(BONE_NAMES.map((b) => [b, [0, 0, 0]])) as Record<BoneName, Rotation>,
    morphs: Object.fromEntries(MORPH_NAMES.map((m) => [m, 0])) as Record<MorphName, number>,
    stage: { push: 0, keyLight: 0, cool: 0, catchlight: 0 },
    lift: 0,
    shift: 0,
    shake: [0, 0],
    dust: 0,
  };
}

export function add(pose: Pose3d, patch: Patch, weight = 1): void {
  for (const [bone, rot] of Object.entries(patch.bones ?? {}) as [BoneName, Partial<Rotation>][]) {
    const t = pose.bones[bone];
    t[0] += (rot[0] ?? 0) * weight;
    t[1] += (rot[1] ?? 0) * weight;
    t[2] += (rot[2] ?? 0) * weight;
  }
  for (const [m, v] of Object.entries(patch.morphs ?? {}) as [MorphName, number][]) {
    pose.morphs[m] += v * weight;
  }
  for (const [k, v] of Object.entries(patch.stage ?? {}) as [StageKey, number][]) {
    pose.stage[k] += v * weight;
  }
}

/** Spreads a neck movement down the five neck bones, most of it near the head. */
export function neck(pitch: number, turn = 0, roll = 0): Patch {
  const share = [0.12, 0.16, 0.2, 0.24, 0.28];
  return {
    bones: Object.fromEntries(
      share.map((s, i) => [`neck${i}`, [pitch * s, turn * s, roll * s]]),
    ) as Patch["bones"],
  };
}

/** Ears: positive points them forward, negative lays them back. The tips follow a little. */
export function ears(left: number, right = left): Patch {
  return {
    bones: {
      "ear.L.0": [left, 0, 0],
      "ear.L.1": [left * 0.35, 0, 0],
      "ear.R.0": [right, 0, 0],
      "ear.R.1": [right * 0.35, 0, 0],
    },
  };
}

export function merge(...patches: Patch[]): Patch {
  const out = { bones: {}, morphs: {}, stage: {} } as Required<Patch>;
  for (const p of patches) {
    for (const [b, r] of Object.entries(p.bones ?? {}) as [BoneName, Partial<Rotation>][]) {
      const t = (out.bones[b] ??= [0, 0, 0]) as Rotation;
      t[0] += r[0] ?? 0;
      t[1] += r[1] ?? 0;
      t[2] += r[2] ?? 0;
    }
    for (const [m, v] of Object.entries(p.morphs ?? {}) as [MorphName, number][]) {
      out.morphs[m] = (out.morphs[m] ?? 0) + v;
    }
    for (const [k, v] of Object.entries(p.stage ?? {}) as [StageKey, number][]) {
      out.stage[k] = (out.stage[k] ?? 0) + v;
    }
  }
  return out;
}

/**
 * The held pose for each emotion: head, ears, lips, lids and the stage. `dir` is 1 on
 * left-to-right pages and -1 on right-to-left ones: curious leans towards the page's content.
 */
export function emotionPose3d(emotion: Emotion, dir: 1 | -1): Patch {
  switch (emotion) {
    case "idle":
      return {};
    case "happy":
      return merge(neck(-12), ears(16), {
        bones: { head: [-10, 0, 0] },
        morphs: { happy_squint: 0.6, lips_wide: 0.75, upper_lip_lift: 0.15 },
        stage: { keyLight: 0.05, catchlight: 0.3 },
      });
    case "laugh":
      return merge(neck(-14), ears(-6, 12), {
        bones: { head: [-16, 0, 0] },
        morphs: { happy_squint: 0.85, lips_wide: 0.6, upper_lip_lift: 0.3 },
        stage: { keyLight: 0.06 },
      });
    case "excited":
      return merge(neck(-14), ears(30), {
        bones: { head: [-8, 0, 0] },
        morphs: { lips_wide: 0.35 },
        stage: { push: -0.05, catchlight: 0.4 },
      });
    case "curious":
      return merge(neck(6, 22 * dir, 6 * dir), {
        bones: {
          head: [2, 12 * dir, 24 * dir],
          "ear.L.0": [dir > 0 ? 38 : -6, 0, 0],
          "ear.L.1": [dir > 0 ? 12 : 0, 0, 0],
          "ear.R.0": [dir > 0 ? -6 : 38, 0, 0],
          "ear.R.1": [dir > 0 ? 0 : 12, 0, 0],
          spine2: [0, 3 * dir, 0],
        },
        morphs: { upper_lip_lift: 0.2 },
        stage: { push: 0.05, catchlight: 0.5 },
      });
    case "serious":
      return merge(neck(5), ears(-24), {
        bones: { head: [7, 0, 0] },
        morphs: { half_closed: 0.15 },
        stage: { cool: 1, keyLight: -0.04 },
      });
    case "thinking":
      return merge(neck(-4, -16 * dir), ears(-8, 6), {
        bones: { head: [-12, -16 * dir, 10 * dir] },
        morphs: { half_closed: 0.5 },
      });
  }
}

/** Listening: the head tilts towards the visitor, ears forward, the camera leans in. */
export const LISTENING: Patch = merge(neck(5, 10), ears(30), {
  bones: { head: [4, 8, 12] },
  stage: { push: 0.04, catchlight: 0.3 },
});
