import type { Emotion } from "@shada/shared";
import type { ControllerView } from "../controller.js";
import { between, type Random } from "../random.js";

/**
 * The 3D camel's bones that are animated. Rotations are in each bone's local frame, in degrees:
 * x pitches (positive tips the bone forward and down: head nods, jaw opens, ears point forward),
 * y turns (positive turns the head towards the camel's left, the viewer's side), z rolls.
 */
export const BONE_NAMES = [
  "spine1",
  "spine2",
  "neck0",
  "neck1",
  "neck2",
  "neck3",
  "head",
  "jaw",
  "ear.L",
  "ear.R",
  "tail0",
  "tail1",
  "front.upper.L",
  "front.lower.L",
  "front.upper.R",
  "front.lower.R",
  "hind.upper.L",
  "hind.lower.L",
  "hind.upper.R",
  "hind.lower.R",
] as const;
export type BoneName = (typeof BONE_NAMES)[number];

export type Rotation = [number, number, number];
export interface Pose3d {
  bones: Record<BoneName, Rotation>;
  /** How far the whole camel is lifted, in model units (the camel is about 1.6 tall). */
  lift: number;
}

type Patch = Partial<Record<BoneName, Partial<Rotation>>>;

export interface Rig3dInput {
  view: ControllerView;
  /** 0–100, from the voice. */
  mouthOpen: number;
  /** 1 on left-to-right screens, -1 on right-to-left: leans point towards the page's content. */
  dir: 1 | -1;
}

export interface Rig3dOptions {
  random: Random;
  reducedMotion: boolean;
}

/** Poses settle in about 300 ms. */
const BLEND_MS = 110;
const MOUTH_ATTACK_MS = 40;
const MOUTH_RELEASE_MS = 90;
/** How far the jaw opens at full voice: enough to read, not enough to look broken. */
const JAW_MAX = 15;

function zeroPose(): Pose3d {
  return {
    bones: Object.fromEntries(BONE_NAMES.map((b) => [b, [0, 0, 0]])) as Record<BoneName, Rotation>,
    lift: 0,
  };
}

function add(pose: Pose3d, patch: Patch, weight = 1): void {
  for (const [bone, rot] of Object.entries(patch) as [BoneName, Partial<Rotation>][]) {
    const target = pose.bones[bone];
    target[0] += (rot[0] ?? 0) * weight;
    target[1] += (rot[1] ?? 0) * weight;
    target[2] += (rot[2] ?? 0) * weight;
  }
}

const neck = (pitch: number, turn = 0, roll = 0): Patch => ({
  neck0: [pitch * 0.2, turn * 0.15, roll * 0.1],
  neck1: [pitch * 0.25, turn * 0.2, roll * 0.2],
  neck2: [pitch * 0.25, turn * 0.3, roll * 0.3],
  neck3: [pitch * 0.3, turn * 0.35, roll * 0.4],
});

const ears = (left: number, right = left): Patch => ({
  "ear.L": [left, 0, 0],
  "ear.R": [right, 0, 0],
});

/** Held pose for each emotion. The neck, head, ears and jaw do the acting; the body stays calm. */
export function emotionPose3d(emotion: Emotion, dir: 1 | -1): Patch {
  switch (emotion) {
    case "idle":
      return {};
    case "happy":
      return { ...neck(-12), head: [-12, 0, 0], ...ears(18) };
    case "laugh":
      return { ...neck(-20), head: [-30, 0, 0], ...ears(-8, 12) };
    case "excited":
      return { ...neck(-14), head: [-8, 0, 0], ...ears(30) };
    case "curious":
      return {
        ...neck(8, 20 * dir),
        head: [4, 14 * dir, 26 * dir],
        "ear.L": [36, 0, 0],
        "ear.R": [-10, 0, 0],
      };
    case "serious":
      return { ...neck(5), head: [8, 0, 0], ...ears(-28) };
    case "thinking":
      return { ...neck(4, -16 * dir), head: [6, -20 * dir, 10 * dir], ...ears(-10, 6) };
  }
}

/** Listening: ears perk forward and the head tips towards the visitor. */
const LISTENING: Patch = { ...neck(6, 12), head: [6, 10, 14], ...ears(32) };

/**
 * Builds each frame of the 3D camel from the controller's view and the voice level: an emotion pose
 * blended over about 300 ms, idle life on top (breathing, neck sway, ear flicks, tail swish, a slow
 * chew), lip sync from the voice, and the one-shot moves. Pure apart from its own smoothing state.
 */
export function createRig3d({ random, reducedMotion }: Rig3dOptions) {
  const life = reducedMotion ? 0.35 : 1;
  const held = zeroPose();
  let mouth = 0;
  let nextFlick = between(random, 1500, 4000);
  let flick: { start: number; ear: "ear.L" | "ear.R" } | null = null;
  let nextLook = between(random, 3000, 6000);
  let look = 0;
  let lookTarget = 0;

  return {
    frame({ view, mouthOpen, dir }: Rig3dInput, now: number, dtMs: number): Pose3d {
      const dt = Math.min(dtMs, 100);
      const s = now / 1000;

      // 1. The held pose: the emotion, plus listening, eased towards.
      const target = zeroPose();
      if (view.emotion !== "idle") add(target, emotionPose3d(view.emotion, dir));
      if (view.listening && !view.talking) add(target, LISTENING);
      const k = 1 - Math.exp(-dt / BLEND_MS);
      for (const bone of BONE_NAMES) {
        const from = held.bones[bone];
        const to = target.bones[bone];
        held.bones[bone] = [
          from[0] + (to[0] - from[0]) * k,
          from[1] + (to[1] - from[1]) * k,
          from[2] + (to[2] - from[2]) * k,
        ];
      }

      const pose = zeroPose();
      add(pose, held.bones);

      // 2. Idle life, always on, calmer when serious.
      const calm = view.emotion === "serious" ? 0.4 : 1;
      const a = life * calm;
      const breath = Math.sin(s * Math.PI * 2 * 0.22);
      add(pose, { spine1: [breath * 0.6 * a, 0, 0], spine2: [-breath * 0.8 * a, 0, 0] });
      add(
        pose,
        neck(Math.sin(s * 0.53) * 3 * a, Math.sin(s * 0.31) * 6 * a, Math.sin(s * 0.41) * 2 * a),
      );
      if (now > nextLook) {
        lookTarget = between(random, -1, 1) * 8 + 4 * dir;
        nextLook = now + between(random, 3500, 7000);
      }
      look += (lookTarget - look) * (1 - Math.exp(-dt / 600));
      add(pose, { head: [0, look * a, 0] });
      add(pose, { tail0: [Math.sin(s * 1.1) * 3 * a, Math.sin(s * 1.7) * 14 * a, 0] });
      add(pose, { tail1: [0, Math.sin(s * 1.7 - 0.8) * 18 * a, 0] });
      if (!flick && now > nextFlick)
        flick = { start: now, ear: random() < 0.5 ? "ear.L" : "ear.R" };
      if (flick) {
        const p = (now - flick.start) / 380;
        if (p >= 1) {
          flick = null;
          nextFlick = now + between(random, 4000, 8000);
        } else add(pose, { [flick.ear]: [-28 * Math.sin(Math.PI * p) * life, 0, 0] });
      }
      // A slow chew while idle or thinking.
      const chewing = !view.talking && (view.emotion === "idle" || view.emotion === "thinking");
      if (chewing) {
        const chew = Math.max(
          0,
          Math.sin(s * Math.PI * 2 * (view.emotion === "thinking" ? 0.9 : 0.6)),
        );
        add(pose, { jaw: [chew * 3 * life, chew * 2 * life, 0] });
      }

      // 3. Emotion beats that move rather than hold.
      const beat = (hz: number) => Math.sin(s * Math.PI * 2 * hz);
      switch (view.emotion) {
        case "happy":
          add(pose, { head: [beat(1.4) * 6 * life, 0, 0] });
          break;
        case "laugh": {
          // "Huh-huh": the jaw drops in quick pulses, the head and chest bounce with it.
          const huh = Math.abs(beat(2.4));
          add(pose, {
            jaw: [5 + huh * 11, 0, 0],
            head: [-huh * 5, 0, 0],
            spine2: [huh * 1.5, 0, 0],
          });
          add(pose, { "ear.L": [beat(3.1) * 10, 0, 0], "ear.R": [-beat(3.1) * 10, 0, 0] });
          pose.lift += huh * 0.006 * life;
          break;
        }
        case "excited": {
          add(pose, { head: [beat(2.6) * 8 * life, 0, 0] });
          pose.lift += Math.abs(beat(1.6)) * 0.012 * life;
          // A front-leg stomp every 1.6 s.
          const stomp = Math.max(0, Math.sin(((s % 1.6) / 1.6) * Math.PI * 2)) ** 2;
          add(pose, {
            "front.upper.L": [-22 * stomp * life, 0, 0],
            "front.lower.L": [38 * stomp * life, 0, 0],
          });
          break;
        }
        case "curious":
          add(pose, { head: [0, 0, beat(0.35) * 3 * life] });
          break;
      }

      // 4. Talking: the jaw follows the voice; small nods follow its energy.
      const level = view.talking ? Math.max(0, Math.min(100, mouthOpen)) / 100 : 0;
      const tau = level > mouth ? MOUTH_ATTACK_MS : MOUTH_RELEASE_MS;
      mouth += (level - mouth) * (1 - Math.exp(-dt / tau));
      if (view.talking) {
        add(pose, { jaw: [mouth * JAW_MAX, 0, 0], head: [mouth * 4 * life, 0, 0] });
        add(pose, neck(mouth * 2 * life));
      }

      // 5. The one-shot moves.
      if (view.trigger) addTrigger(pose, view.trigger, view.triggerElapsed, life);

      return pose;
    },
  };
}

function addTrigger(pose: Pose3d, trigger: "greet" | "hop" | "bow", elapsed: number, life: number) {
  const amount = Math.max(life, 0.6);
  switch (trigger) {
    case "greet": {
      const p = Math.min(1, elapsed / 1200);
      const env = Math.sin(Math.PI * p);
      // Two nods and a lip wiggle.
      add(pose, { head: [Math.sin(p * Math.PI * 4) * 10 * env * amount, 0, 0] });
      add(pose, neck(-6 * env * amount));
      add(pose, { jaw: [Math.abs(Math.sin(p * Math.PI * 6)) * 7 * env, 0, 0] });
      add(pose, ears(14 * env));
      break;
    }
    case "hop": {
      const p = Math.min(1, elapsed / 900);
      // Crouch, spring up, land.
      const air = p > 0.2 && p < 0.8 ? Math.sin(((p - 0.2) / 0.6) * Math.PI) : 0;
      const crouch =
        p < 0.2
          ? Math.sin((p / 0.2) * Math.PI)
          : p > 0.8
            ? Math.sin(((p - 0.8) / 0.2) * Math.PI)
            : 0;
      pose.lift += air * 0.06 * amount - crouch * 0.015;
      const tuck = air * amount;
      add(pose, {
        "front.upper.L": [-18 * tuck, 0, 0],
        "front.lower.L": [34 * tuck, 0, 0],
        "front.upper.R": [-18 * tuck, 0, 0],
        "front.lower.R": [34 * tuck, 0, 0],
        "hind.upper.L": [14 * tuck, 0, 0],
        "hind.lower.L": [-20 * tuck, 0, 0],
        "hind.upper.R": [14 * tuck, 0, 0],
        "hind.lower.R": [-20 * tuck, 0, 0],
        head: [-8 * tuck, 0, 0],
      });
      add(pose, ears(-16 * tuck));
      break;
    }
    case "bow": {
      const p = Math.min(1, elapsed / 2200);
      // Down slowly, hold, back up.
      const env = p < 0.35 ? ease(p / 0.35) : p < 0.6 ? 1 : 1 - ease((p - 0.6) / 0.4);
      add(pose, neck(34 * env * amount), 1);
      add(pose, { head: [16 * env * amount, 0, 0] });
      add(pose, ears(-10 * env));
      break;
    }
  }
}

function ease(t: number): number {
  return t * t * (3 - 2 * t);
}
