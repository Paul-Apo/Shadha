import type { ControllerView } from "../controller.js";
import { between, type Random } from "../random.js";
import {
  BONE_NAMES,
  LISTENING,
  MORPH_NAMES,
  STAGE_KEYS,
  add,
  ears,
  emotionPose3d,
  neck,
  zeroPose,
  type Pose3d,
} from "./rig3d-poses.js";

export {
  BONE_NAMES,
  MORPH_NAMES,
  emotionPose3d,
  type BoneName,
  type MorphName,
  type Pose3d,
} from "./rig3d-poses.js";

export interface Rig3dInput {
  view: ControllerView;
  /** 0–100, the voice's loudness. */
  mouthOpen: number;
  /** 0–1, how bright the voice sounds (its share of high frequencies); 0.5 when unknown. */
  brightness?: number;
  /** 1 on left-to-right screens, -1 on right-to-left. */
  dir: 1 | -1;
  /** How far the camel's body is turned from the camera, in degrees, so it can glance at it. */
  cameraTurn: number;
  /** Where the visitor is on screen, -1 to 1 (x: left to right, y: bottom to top); absent: ahead. */
  lookAt?: { x: number; y: number };
}

export interface Rig3dOptions {
  random: Random;
  reducedMotion: boolean;
}

/** Held poses settle in about 300 ms. */
const BLEND_MS = 100;
/** The model's head and neck are sculpted turned aside; looking at the camera makes up for it. */
const HEAD_YAW = 28;
/** A slightly lowered nose reads as looking at the visitor rather than over them. */
const FACE_PITCH = 16;
const MOUTH_ATTACK_MS = 35;
const MOUTH_RELEASE_MS = 80;
/** How far the jaw opens at full voice. */
const JAW_MAX = 20;
const BLINK_MS = 160;
const SPEECH_NOD_MS = 600;
/** How far the head turns to follow a visitor at the edge of the camera's view. */
export const LOOK_YAW_MAX = 22;
export const LOOK_PITCH_MAX = 7;
/** Follow movements smaller than this (in -1..1 units) are ignored, so a still visitor gets a still camel. */
const LOOK_DEADZONE = 0.04;
/** How quickly the head catches up with a moving visitor. */
const LOOK_MS = 350;

/**
 * Builds each frame of the 3D camel from the controller's view and the voice: the held pose for the
 * emotion (blended over ~300 ms), idle life on top (breathing, neck sway, ear flicks, a tail swish,
 * a slow chew, blinks, weight shifts), noticing the visitor, lip sync, emotion beats and the
 * one-shot moves. Pure apart from its own smoothing state and the random source it is given.
 */
export function createRig3d({ random, reducedMotion }: Rig3dOptions) {
  const life = reducedMotion ? 0.35 : 1;
  const held = zeroPose();
  let mouth = 0;
  let prevMouth = 0;
  let rising = false;
  let bright = 0.5;
  let wobble = { side: 1 as 1 | -1, start: -1e9, size: 0 };
  let nod = { start: -1e9, size: 0 };
  let nextFlick = between(random, 1200, 2600);
  let flick: { start: number; ear: "L" | "R" } | null = null;
  let nextBlink = between(random, 1500, 4000);
  let blinkAt = -1e9;
  let doubleBlink = false;
  let nextLook = 0;
  let look = { yaw: 0, pitch: 0 };
  let lookTarget = { yaw: 0, pitch: 0 };
  let nextShift = between(random, 5000, 8000);
  let shift = 0;
  let shiftTarget = 0;
  let notice = -1e9;
  let wasEngaged: boolean | undefined;
  let attention = 0;
  let listen = 0;
  let dust = 0;
  let lastStomp = -1;
  let hopLanded = false;
  let follow = { x: 0, y: 0 };
  let followTarget = { x: 0, y: 0 };

  return {
    /** The camel has spotted someone: ears snap forward and it blinks. */
    notice(now: number) {
      notice = now;
      blinkAt = now + 120;
    },

    frame(input: Rig3dInput, now: number, dtMs: number): Pose3d {
      const { view, mouthOpen, dir, cameraTurn } = input;
      const dt = Math.min(dtMs, 100);
      const s = now / 1000;
      const beat = (hz: number) => Math.sin(s * Math.PI * 2 * hz);
      const engaged = view.listening || view.talking;
      const listening = view.listening && !view.talking;
      const k = 1 - Math.exp(-dt / BLEND_MS);
      listen += (Number(listening) - listen) * (1 - Math.exp(-dt / 180));
      attention += (Number(engaged) - attention) * (wasEngaged === undefined ? 1 : k);

      // 1. The held pose: emotion, plus listening, eased towards.
      const target = zeroPose();
      if (view.emotion !== "idle") add(target, emotionPose3d(view.emotion, dir));
      add(target, LISTENING, listen);
      for (const b of BONE_NAMES) {
        const from = held.bones[b];
        const to = target.bones[b];
        held.bones[b] = [
          from[0] + (to[0] - from[0]) * k,
          from[1] + (to[1] - from[1]) * k,
          from[2] + (to[2] - from[2]) * k,
        ];
      }
      for (const m of MORPH_NAMES) held.morphs[m] += (target.morphs[m] - held.morphs[m]) * k;
      for (const key of STAGE_KEYS) held.stage[key] += (target.stage[key] - held.stage[key]) * k;

      const pose = zeroPose();
      add(pose, held);
      pose.stage.catchlight += 1;

      // 2. Noticing: when a visitor starts talking or the camel starts answering, it perks up,
      //    looks at the camera and blinks.
      if (engaged && !wasEngaged) {
        notice = now;
        blinkAt = now + 120;
      }
      wasEngaged = engaged;
      const np = (now - notice) / 900;
      if (np >= 0 && np < 1) {
        const snap = np < 0.2 ? np / 0.2 : 1 - ease((np - 0.2) / 0.8) * 0.5;
        add(pose, ears(24 * snap));
        pose.stage.catchlight += 0.8 * Math.sin(Math.PI * Math.min(1, np * 1.5));
      }

      // 3. Idle life, always on, calmer when serious.
      const calm = view.emotion === "serious" ? 0.35 : 1;
      const a = life * calm;
      const breath = beat(0.22);
      add(pose, {
        bones: { spine1: [breath * 0.7 * a, 0, 0], spine2: [-breath * 0.9 * a, 0, 0] },
      });
      pose.lift += breath * 0.002 * a;
      add(pose, neck(breath * 0.7 * life * (1 - attention)));

      // Following: ease towards where the visitor stands, ignoring tiny movements.
      const seen = input.lookAt;
      const wanted = seen ? { x: clamp(seen.x, -1, 1), y: clamp(seen.y, -1, 1) } : { x: 0, y: 0 };
      if (
        !seen ||
        Math.abs(wanted.x - followTarget.x) > LOOK_DEADZONE ||
        Math.abs(wanted.y - followTarget.y) > LOOK_DEADZONE
      ) {
        followTarget = wanted;
      }
      const fk = 1 - Math.exp(-dt / (seen ? LOOK_MS : LOOK_MS * 2));
      follow = {
        x: follow.x + (followTarget.x - follow.x) * fk,
        y: follow.y + (followTarget.y - follow.y) * fk,
      };
      const followed = Boolean(seen);

      // Gaze: home is the visitor. The head and neck turn to the camera (or to where the visitor
      // stands) and stay there, with a brief glance aside now and then; while engaged or
      // following someone it never looks far away.
      const face = cameraTurn + HEAD_YAW + follow.x * LOOK_YAW_MAX;
      const facePitch = FACE_PITCH - follow.y * LOOK_PITCH_MAX;
      if (nextLook === 0) look = { yaw: face, pitch: facePitch };
      if (now > nextLook) {
        const aside = nextLook !== 0 && !followed && random() < 0.3;
        lookTarget = aside
          ? { yaw: between(random, -18, 18), pitch: between(random, -6, 4) - FACE_PITCH }
          : { yaw: between(random, -3, 3), pitch: between(random, -2, 2) };
        nextLook = now + (aside ? between(random, 900, 1600) : between(random, 3000, 6000));
        if (!aside && random() < 0.4) blinkAt = now + 80;
      }
      // Glances are offsets from wherever home is, so they follow the visitor too.
      const gaze =
        engaged || followed
          ? { yaw: face + (engaged ? 0 : lookTarget.yaw * 0.3), pitch: facePitch }
          : { yaw: face + lookTarget.yaw, pitch: facePitch + lookTarget.pitch };
      const gk = 1 - Math.exp(-dt / (engaged ? 220 : 520));
      look = {
        yaw: look.yaw + (gaze.yaw - look.yaw) * gk,
        pitch: look.pitch + (gaze.pitch - look.pitch) * gk,
      };
      const pitch = facePitch + (look.pitch - facePitch) * life;
      const yaw = face + (look.yaw - face) * life;
      add(pose, neck(FACE_PITCH * 0.25, face * 0.6));
      add(pose, {
        bones: { head: [pitch - FACE_PITCH * 0.25, yaw - face * 0.6, 0] },
      });

      // Weight shifts every few seconds.
      if (now > nextShift) {
        shiftTarget = between(random, -1, 1);
        nextShift = now + between(random, 5000, 9000);
      }
      shift += (shiftTarget - shift) * (1 - Math.exp(-dt / 900));
      pose.shift += shift * 0.008 * a;
      add(pose, { bones: { spine1: [0, 0, shift * 1.2 * a], spine2: [0, 0, -shift * 0.8 * a] } });

      // Tail swish: a wave down the tail.
      add(pose, {
        bones: {
          tail0: [beat(0.37) * 3 * a, beat(0.55) * 10 * a, 0],
          tail1: [0, Math.sin(s * Math.PI * 2 * 0.55 - 0.7) * 14 * a, 0],
          tail2: [0, Math.sin(s * Math.PI * 2 * 0.55 - 1.4) * 18 * a, 0],
        },
      });

      // Ear flicks every 2–3 s.
      if (!flick && now > nextFlick) flick = { start: now, ear: random() < 0.5 ? "L" : "R" };
      if (flick) {
        const p = (now - flick.start) / 320;
        if (p >= 1) {
          flick = null;
          nextFlick = now + between(random, 2000, 3200);
        } else {
          const f = Math.sin(Math.PI * p) * life;
          const base = flick.ear === "L" ? "ear.L.0" : "ear.R.0";
          const tip = flick.ear === "L" ? "ear.L.1" : "ear.R.1";
          add(pose, { bones: { [base]: [-14 * f, 0, 10 * f], [tip]: [-22 * f, 0, 0] } });
        }
      }

      // Blinks every 3–6 s, sometimes twice; slow while serious or listening.
      if (now > nextBlink) {
        blinkAt = now;
        doubleBlink = random() < 0.25;
        nextBlink = now + between(random, 3000, 6000);
      }
      const slow = view.emotion === "serious" || (view.listening && !view.talking);
      const blinkMs = slow ? BLINK_MS * 2 : BLINK_MS;
      const bp = (now - blinkAt) / blinkMs;
      let blink = bp >= 0 && bp < 1 ? Math.sin(Math.PI * bp) : 0;
      if (doubleBlink) {
        const bp2 = (now - blinkAt - blinkMs * 1.6) / blinkMs;
        if (bp2 >= 0 && bp2 < 1) blink = Math.max(blink, Math.sin(Math.PI * bp2));
      }
      pose.morphs.blink += blink;

      // A slow chew while idle or thinking (never while talking, listening or serious).
      const chewing =
        !view.talking &&
        !view.listening &&
        (view.emotion === "idle" || view.emotion === "thinking");
      if (chewing) {
        const hz = view.emotion === "thinking" ? 0.8 : 0.55;
        pose.morphs.chew += Math.sin(s * Math.PI * 2 * hz) * 0.8 * life;
        add(pose, { bones: { jaw: [Math.max(0, beat(hz * 2)) * 2.5 * life, 0, 0] } });
      }

      // 4. Emotion beats that move rather than hold.
      switch (view.emotion) {
        case "happy":
          pose.lift += beat(0.7) ** 2 * 0.003 * life;
          break;
        case "laugh": {
          // Let the jaw carry the laugh, with a small follow-through in the chest and head.
          const phrase = Math.max(0, beat(0.45));
          const ha = beat(2.6) ** 2 * ease(phrase);
          add(pose, {
            bones: {
              jaw: [4 + ha * 16, 0, 0],
              head: [-ha * 2 * life, 0, 0],
              spine2: [ha * life, 0, 0],
            },
            morphs: { mouth_open: 0.2 + ha * 0.8, upper_lip_lift: ha * 0.4 },
          });
          pose.lift += ha * 0.004 * life;
          break;
        }
        case "excited": {
          // A front-leg stomp every 1.5 s, with a puff of sand when the hoof lands.
          const cycle = s / 1.5;
          const p = cycle % 1;
          const stomp = p < 0.5 ? Math.sin(p * 2 * Math.PI) ** 2 : 0;
          add(pose, {
            bones: {
              "front.upper.L": [-24 * stomp * life, 0, 0],
              "front.lower.L": [44 * stomp * life, 0, 0],
              "front.foot.L": [16 * stomp * life, 0, 0],
            },
          });
          if (p >= 0.5 && Math.floor(cycle) !== lastStomp) {
            lastStomp = Math.floor(cycle);
            dust += 1;
          }
          pose.lift += stomp * 0.004 * life;
          break;
        }
        case "thinking":
          add(pose, { bones: { head: [0, beat(0.12) * 4 * life, 0] } });
          break;
      }

      // 5. Talking: the jaw and lips follow the voice; bright sounds widen and lift the lips; each
      //    syllable peak wobbles a lip; stressed beats nod the head. Closed in silence.
      const level = view.talking ? Math.max(0, Math.min(100, mouthOpen)) / 100 : 0;
      const tau = level > mouth ? MOUTH_ATTACK_MS : MOUTH_RELEASE_MS;
      mouth += (level - mouth) * (1 - Math.exp(-dt / tau));
      bright += ((input.brightness ?? 0.5) - bright) * (1 - Math.exp(-dt / 60));
      if (view.talking) {
        const up = mouth > prevMouth + 0.002;
        if (rising && !up && prevMouth > 0.3) {
          wobble = { side: wobble.side === 1 ? -1 : 1, start: now, size: Math.min(1, prevMouth) };
          if (prevMouth > 0.6 && now - nod.start >= SPEECH_NOD_MS) {
            nod = { start: now, size: 3 * prevMouth };
          }
        }
        rising = up;
      } else {
        rising = false;
      }
      const shape = Math.max(0, Math.min(1, (bright - 0.25) / 0.5));
      add(pose, {
        bones: { jaw: [mouth * JAW_MAX, 0, 0] },
        morphs: {
          mouth_open: mouth,
          lips_wide: mouth * shape * 0.7,
          upper_lip_lift: mouth * (0.15 + shape * 0.5),
        },
      });
      prevMouth = mouth;
      const wp = (now - wobble.start) / 220;
      if (wp >= 0 && wp < 1) {
        const w = Math.sin(Math.PI * wp) * wobble.size * 0.8;
        pose.morphs[wobble.side === 1 ? "lip_wobble_left" : "lip_wobble_right"] += w;
      }
      const ndp = (now - nod.start) / SPEECH_NOD_MS;
      if (ndp >= 0 && ndp < 1) {
        add(pose, { bones: { head: [Math.sin(Math.PI * ndp) ** 2 * nod.size * life, 0, 0] } });
      }

      // 6. The one-shot moves.
      if (view.trigger) {
        const landed = addTrigger(pose, view.trigger, view.triggerElapsed, life);
        if (view.trigger === "hop") {
          if (landed && !hopLanded) dust += 1;
          hopLanded = landed;
        }
      } else hopLanded = false;
      // Ease the gaze back to the visitor without twisting the neck along with it.
      const { head, neck0, neck1, neck2, neck3, neck4 } = pose.bones;
      const combinedYaw = head[1] + neck0[1] + neck1[1] + neck2[1] + neck3[1] + neck4[1];
      head[1] += (face - combinedYaw) * attention;
      pose.dust = dust;

      // Keep the lids and lips within what the shapes were sculpted for.
      for (const m of MORPH_NAMES) {
        pose.morphs[m] = m === "chew" ? clamp(pose.morphs[m], -1, 1) : clamp(pose.morphs[m], 0, 1);
      }
      return pose;
    },
  };
}

/** Returns true once a hop has landed. */
function addTrigger(
  pose: Pose3d,
  trigger: "greet" | "hop" | "bow",
  elapsed: number,
  life: number,
): boolean {
  const amount = Math.max(life, 0.6);
  switch (trigger) {
    case "greet": {
      const p = Math.min(1, elapsed / 1200);
      const env = Math.sin(Math.PI * p);
      const wiggle = Math.sin(p * Math.PI * 6);
      // Ears up, two nods and a wobble of the lips.
      add(pose, { bones: { head: [Math.sin(p * Math.PI * 4) * 10 * env * amount, 0, 0] } });
      add(pose, neck(-6 * env * amount));
      add(pose, ears(22 * env));
      add(pose, {
        bones: { jaw: [Math.abs(wiggle) * 6 * env, 0, 0] },
        morphs: {
          lip_wobble_left: Math.max(0, wiggle) * env,
          lip_wobble_right: Math.max(0, -wiggle) * env,
          lips_wide: 0.4 * env,
        },
      });
      return false;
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
      pose.lift += air * 0.07 * amount - crouch * 0.018;
      const tuck = air * amount;
      add(pose, {
        bones: {
          "front.upper.L": [-18 * tuck, 0, 0],
          "front.lower.L": [36 * tuck, 0, 0],
          "front.upper.R": [-18 * tuck, 0, 0],
          "front.lower.R": [36 * tuck, 0, 0],
          "hind.upper.L": [14 * tuck, 0, 0],
          "hind.lower.L": [-20 * tuck, 0, 0],
          "hind.upper.R": [14 * tuck, 0, 0],
          "hind.lower.R": [-20 * tuck, 0, 0],
          head: [-8 * tuck, 0, 0],
        },
        morphs: { lips_wide: 0.4 * tuck },
      });
      add(pose, ears(-16 * tuck));
      return p >= 0.8;
    }
    case "bow": {
      const p = Math.min(1, elapsed / 2200);
      // Down slowly, eyes closed for the hold, back up.
      const env = p < 0.35 ? ease(p / 0.35) : p < 0.6 ? 1 : 1 - ease((p - 0.6) / 0.4);
      add(pose, neck(34 * env * amount));
      add(pose, { bones: { head: [16 * env * amount, 0, 0] }, morphs: { blink: env * env } });
      add(pose, ears(-10 * env));
      return false;
    }
  }
}

function ease(t: number): number {
  return t * t * (3 - 2 * t);
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}
