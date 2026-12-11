import { EMOTIONS, type Emotion } from "@shada/shared";
import type { ControllerView, Trigger } from "../controller.js";
import { TASSEL_PARTS } from "../parts.js";
import { between, type Random } from "../random.js";
import {
  LISTENING_EARS,
  ears,
  LISTENING_TILT,
  MOUTH_PARTS,
  REST,
  addPose,
  blendPose,
  copyPose,
  emotionPose,
  restPose,
  setPose,
  type Pose,
} from "./pose.js";

export interface RigInput {
  view: ControllerView;
  /** 0–100, from the voice. */
  mouthOpen: number;
  /** 1 on left-to-right screens, -1 on right-to-left. */
  dir: 1 | -1;
}

export interface RigOptions {
  random: Random;
  reducedMotion: boolean;
}

/** Time constants (ms) for exponential smoothing. */
const BLEND_MS = 110; // emotion poses settle in about 300 ms
const MOUTH_ATTACK_MS = 45;
const MOUTH_RELEASE_MS = 85;

const BLINK_MS = 150;
const FLICK_MS = 320;

const TASSEL_SPRING = [
  { k: 95, c: 5.2, spread: -1 },
  { k: 70, c: 4.4, spread: 0.4 },
  { k: 115, c: 6, spread: 1 },
] as const;

const ease = (dt: number, tau: number) => 1 - Math.exp(-dt / tau);
const clamp01 = (n: number) => Math.min(1, Math.max(0, n));
const bump = (p: number) => (p <= 0 || p >= 1 ? 0 : Math.sin(Math.PI * p));
const smoothstep = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Offsets for a playing trigger, `p` from 0 to 1. Returns the body lift for the tassels. */
function applyTrigger(out: Pose, trigger: Trigger, p: number, reduced: boolean): void {
  switch (trigger) {
    case "greet": {
      const env = bump(p);
      const a = reduced ? 0.5 : 1;
      addPose(out, { head: { r: -6 * Math.sin(2 * Math.PI * 2 * p) * env } }, a);
      const w = Math.sin(2 * Math.PI * 7 * p) * env;
      addPose(
        out,
        {
          "upper-lip-left": { r: 6 * w },
          "upper-lip-right": { r: -6 * w },
          "lower-lip": { y: 2 * Math.abs(w) },
          ...ears(8 * env),
        },
        a,
      );
      return;
    }
    case "hop": {
      if (reduced) {
        addPose(out, { head: { r: -3 * bump(p) } });
        return;
      }
      const squashIn = bump(p / 0.2);
      const air = bump((p - 0.18) / 0.5);
      const squashOut = bump((p - 0.66) / 0.2);
      out.body.y += -38 * air;
      out.body.sy *= 1 - 0.06 * squashIn - 0.07 * squashOut + 0.035 * air;
      out.body.sx *= 1 + 0.04 * squashIn + 0.05 * squashOut - 0.02 * air;
      // The shadow shrinks and fades as the camel leaves the ground.
      out.shadow.sx *= 1 - 0.25 * air;
      out.shadow.sy *= 1 - 0.25 * air;
      addPose(out, {
        head: { r: 4 * air - 3 * squashOut },
        tail: { r: -14 * air },
        ...ears(-12 * air),
      });
      return;
    }
    case "bow": {
      const env = smoothstep(0, 0.35, p) * (1 - smoothstep(0.65, 1, p));
      const a = reduced ? 0.6 : 1;
      addPose(
        out,
        {
          // Most of the bow is in the neck, so the head stays seated on it.
          "neck-lower": { r: -3 * env },
          "neck-upper": { r: -9 * env },
          head: { r: -7 * env },
          // The eyes close softly for the bow.
          "eyelid-left": { y: 34 * env },
          "eyelid-right": { y: 37 * env },
          ...ears(-6 * env),
        },
        a,
      );
      return;
    }
  }
}

/**
 * The camel's motion, one frame at a time: the blended emotion pose, idle life
 * (breathing, blinks, chewing, ear flicks), talking, triggers and spring tassels.
 * Pure apart from its own state and the injected random source.
 */
export function createRig({ random, reducedMotion }: RigOptions) {
  const amp = reducedMotion ? 0.4 : 1;
  const current = restPose();
  const weights = Object.fromEntries(EMOTIONS.map((e) => [e, e === "idle" ? 1 : 0])) as Record<
    Emotion,
    number
  >;
  let talkWeight = 0;
  let mouth = 0;
  let nextBlink = Number.NaN;
  let blinkAt = -Infinity;
  let echoBlink = Number.NaN;
  let nextFlick = Number.NaN;
  let flickAt = -Infinity;
  let flickEar: "ear-left" | "ear-right" = "ear-right";
  const tassels = TASSEL_SPRING.map(() => ({ angle: 0, velocity: 0 }));
  const lift = { y: 0, v: 0 };

  function frame({ view, mouthOpen, dir }: RigInput, now: number, dtMs: number): Pose {
    const dt = Math.min(Math.max(dtMs, 0), 50);
    if (Number.isNaN(nextBlink)) {
      nextBlink = now + between(random, 3000, 7000);
      nextFlick = now + between(random, 4000, 8000);
    }

    // 1. Target pose: the emotion, then listening, with the mouth closed while talking.
    const target = addPose(restPose(), emotionPose(view.emotion, dir), reducedMotion ? 0.6 : 1);
    if (view.listening) {
      setPose(target, LISTENING_EARS);
      addPose(target, LISTENING_TILT, reducedMotion ? 0.6 : 1);
    }
    if (view.talking) for (const part of MOUTH_PARTS) target[part] = { ...REST };
    const k = ease(dt, BLEND_MS);
    blendPose(current, target, k);
    for (const e of EMOTIONS) weights[e] += ((e === view.emotion ? 1 : 0) - weights[e]) * k;
    talkWeight += ((view.talking ? 1 : 0) - talkWeight) * k;

    const out = copyPose(current);
    const tau = (ms: number) => (2 * Math.PI * now) / ms;

    // 2. Breathing: the neck rises a touch and the body swells.
    const breath = Math.sin(tau(4200));
    out.body.sy *= 1 + 0.004 * breath * amp;
    out["neck-lower"].sy *= 1 + 0.008 * breath * amp;
    out.head.r += 0.6 * Math.sin(tau(4200) + 0.6) * amp;
    out.tail.r += 4 * Math.sin(tau(5300)) * amp;

    // 3. Blinks every 3–7 s, sometimes doubled.
    if (now >= nextBlink) {
      blinkAt = now;
      nextBlink = now + between(random, 3000, 7000);
      echoBlink = random() < 0.15 ? now + 260 : Number.NaN;
    } else if (now >= echoBlink) {
      blinkAt = now;
      echoBlink = Number.NaN;
    }
    const b = bump((now - blinkAt) / BLINK_MS);
    // The upper lids slide down over the eyes (from wherever the emotion holds them).
    out["eyelid-left"].y += (34 - out["eyelid-left"].y) * b;
    out["eyelid-right"].y += (37 - out["eyelid-right"].y) * b;

    // 4. A slow chew when the mouth is free.
    const mouthBusy = view.talking || view.trigger === "greet";
    const chewWeight = mouthBusy ? 0 : 1 - weights.laugh - weights.excited;
    if (chewWeight > 0.01) {
      const period = 1900 + 900 * weights.thinking;
      const depth = (1.4 + 1.0 * weights.thinking) * chewWeight * amp;
      // Camels chew side to side: the jaw circles, the lower lip lags a little behind.
      const side = Math.sin(tau(period));
      const drop = 0.5 - 0.5 * Math.cos(tau(period / 2));
      out.jaw.x += 2.2 * depth * side;
      out.jaw.y += 1.2 * depth * drop;
      out["lower-lip"].x += 1.2 * depth * Math.sin(tau(period) - 0.6);
      out["upper-lip-right"].r += -1.2 * depth * drop;
    }

    // 5. An ear flick every 4–8 s.
    if (now >= nextFlick) {
      flickAt = now;
      flickEar = random() < 0.5 ? "ear-left" : "ear-right";
      nextFlick = now + between(random, 4000, 8000);
    }
    const flick = 12 * bump((now - flickAt) / FLICK_MS) * amp;
    out[flickEar].r += flickEar === "ear-left" ? -flick : flick;

    // 6. Emotion rhythm: laughter bounces the head, excitement the whole camel.
    const laughBeat = Math.abs(Math.sin(tau(760))) * weights.laugh * amp;
    out.head.y += -3 * laughBeat;
    out["neck-upper"].r += 1 * laughBeat;
    if (!view.talking) out.jaw.y += 4 * laughBeat;
    const hop = Math.abs(Math.sin(tau(640))) * weights.excited * amp;
    out.body.y += -5 * hop;
    addPose(out, ears(3 * Math.sin(tau(640)) * weights.excited * amp));

    // 7. Talking: the voice opens the jaw and lower lip and parts the upper lip; light nods.
    const wanted = view.talking ? clamp01(mouthOpen / 100) : 0;
    mouth += (wanted - mouth) * ease(dt, wanted > mouth ? MOUTH_ATTACK_MS : MOUTH_RELEASE_MS);
    if (wanted === 0 && mouth < 0.01) mouth = 0;
    if (mouth > 0) {
      // The jaw drops and the dark mouth stretches open behind the lips. The opening drifts
      // between wide and rounder shapes, so speech doesn't look like one flap repeated.
      const wide = 0.5 + 0.5 * Math.sin(tau(430));
      out.jaw.y += 19 * mouth;
      out["lower-lip"].y += 3 * mouth;
      out.mouth.sy *= 1 + 0.45 * mouth;
      out.mouth.sx *= 1 - 0.1 * (1 - wide) * mouth;
      out["upper-lip-left"].y += -3 * mouth;
      out["upper-lip-right"].y += -3 * mouth;
      out["upper-lip-left"].x += -(0.5 + 2 * wide) * mouth;
      out["upper-lip-right"].x += (0.5 + 2 * wide) * mouth;
    }
    out.head.r += 1.6 * Math.sin(tau(620)) * (0.3 + 0.7 * mouth) * talkWeight * amp;

    // 8. Triggers play on top.
    if (view.trigger) {
      const duration = { greet: 1200, hop: 900, bow: 2200 }[view.trigger];
      applyTrigger(out, view.trigger, clamp01(view.triggerElapsed / duration), reducedMotion);
    }

    // 9. Tassels: springs that try to hang straight down, so they lag and sway after the head.
    const worldAngle = out.body.r + out["neck-lower"].r + out["neck-upper"].r + out.head.r;
    const y = out.body.y + out.head.y;
    const sec = dt / 1000;
    const vy = sec > 0 ? (y - lift.y) / sec : 0;
    const ay = sec > 0 ? (vy - lift.v) / sec : 0;
    lift.y = y;
    lift.v = vy;
    TASSEL_SPRING.forEach((spring, i) => {
      const t = tassels[i];
      if (!t) return;
      const goal = -0.85 * worldAngle;
      const fling = Math.max(-4000, Math.min(4000, ay)) * 0.012 * spring.spread;
      const swing = 26 * Math.sin(tau(320) + i) * weights.excited * amp;
      const steps = Math.max(1, Math.ceil(sec / 0.008));
      const h = sec / steps;
      for (let s = 0; s < steps; s++) {
        const accel = spring.k * (goal - t.angle) - spring.c * t.velocity + fling + swing;
        t.velocity += accel * h;
        t.angle += t.velocity * h;
      }
      t.angle = Math.max(-35, Math.min(35, t.angle));
      const part = TASSEL_PARTS[i];
      if (part) out[part].r += t.angle;
    });

    return out;
  }

  return { frame };
}
export type Rig = ReturnType<typeof createRig>;
