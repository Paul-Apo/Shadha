import type { Emotion } from "@shada/shared";
import { describe, expect, it } from "vitest";
import type { ControllerView, Trigger } from "../controller.js";
import { seededRandom } from "../random.js";
import { createRig } from "./rig.js";

function v(over: Partial<ControllerView> = {}): ControllerView {
  return {
    mode: "idle",
    emotion: "idle",
    talking: false,
    listening: false,
    trigger: null,
    triggerElapsed: 0,
    ...over,
  };
}

/** Runs the rig at 60 fps and returns every frame. */
function run(opts: {
  ms: number;
  view?: (t: number) => ControllerView;
  mouth?: (t: number) => number;
  reduced?: boolean;
  seed?: number;
}) {
  const rig = createRig({
    random: seededRandom(opts.seed ?? 1),
    reducedMotion: opts.reduced ?? false,
  });
  const frames = [];
  for (let t = 0; t <= opts.ms; t += 16) {
    frames.push({
      t,
      pose: rig.frame(
        { view: (opts.view ?? (() => v()))(t), mouthOpen: opts.mouth?.(t) ?? 0, dir: 1 },
        t,
        16,
      ),
    });
  }
  return frames;
}

describe("idle life", () => {
  it("blinks every 3–7 s", () => {
    const frames = run({ ms: 20_000 });
    const closed = frames.filter((f) => f.pose["eyelid-right"].y > 25).map((f) => f.t);
    const starts = closed.filter((t, i) => i === 0 || t - (closed[i - 1] ?? 0) > 100);
    expect(starts.length).toBeGreaterThanOrEqual(3);
    expect(starts[0]).toBeGreaterThanOrEqual(3000);
    expect(starts[0]).toBeLessThanOrEqual(7000);
    starts.slice(1).forEach((t, i) => expect(t - (starts[i] ?? 0)).toBeLessThanOrEqual(7100));
  });

  it("is the same for the same seed", () => {
    const a = run({ ms: 8000, seed: 5 }).map((f) => f.pose["ear-right"].r);
    const b = run({ ms: 8000, seed: 5 }).map((f) => f.pose["ear-right"].r);
    expect(a).toEqual(b);
  });
});

describe("talking", () => {
  it("opens the jaw with the voice and closes the lips fully at 0", () => {
    const talking = v({ mode: "talking", talking: true });
    const frames = run({ ms: 2000, view: () => talking, mouth: (t) => (t < 1000 ? 80 : 0) });
    const open = frames.find((f) => f.t === 992)?.pose;
    const shut = frames.at(-1)?.pose;
    expect(open?.jaw.y).toBeGreaterThan(10);
    expect(open?.mouth.sy).toBeGreaterThan(1.25);
    for (const part of ["jaw", "lower-lip", "upper-lip-left", "upper-lip-right"] as const) {
      expect(Math.abs(shut?.[part].r ?? 1), part).toBeLessThan(0.05);
      expect(Math.abs(shut?.[part].x ?? 1), part).toBeLessThan(0.05);
      expect(Math.abs(shut?.[part].y ?? 1), part).toBeLessThan(0.05);
    }
    expect(Math.abs((shut?.mouth.sy ?? 0) - 1)).toBeLessThan(0.01);
  });

  it("smooths a jittery level", () => {
    const talking = v({ mode: "talking", talking: true });
    const frames = run({
      ms: 1000,
      view: () => talking,
      mouth: (t) => (Math.floor(t / 16) % 2 ? 100 : 0),
    });
    const jaws = frames.slice(20).map((f) => f.pose.jaw.y);
    const steps = jaws.slice(1).map((j, i) => Math.abs(j - (jaws[i] ?? 0)));
    expect(Math.max(...steps)).toBeLessThan(5);
  });
});

describe("emotions and triggers", () => {
  it("blends into a new emotion in about 300 ms rather than jumping", () => {
    const frames = run({
      ms: 600,
      view: () => v({ mode: "emotion", emotion: "laugh" as Emotion }),
    });
    const at = (t: number) => frames.find((f) => f.t === t)?.pose.head.r ?? 0;
    expect(at(16)).toBeLessThan(4.5);
    expect(at(400)).toBeGreaterThan(7);
  });

  it("listening perks the ears whatever the emotion", () => {
    const frames = run({
      ms: 800,
      view: () => v({ mode: "listening", emotion: "serious", listening: true }),
    });
    expect(frames.at(-1)?.pose["ear-right"].r).toBeLessThan(-12);
  });

  const trigger = (name: Trigger, reduced = false) =>
    run({
      ms: 1000,
      reduced,
      view: (t) => v({ mode: "trigger", trigger: name, triggerElapsed: t }),
    });

  it("hops with a lift and swings the tassels", () => {
    const frames = trigger("hop");
    expect(Math.min(...frames.map((f) => f.pose.body.y))).toBeLessThan(-30);
    expect(Math.max(...frames.map((f) => Math.abs(f.pose["tassel-1"].r)))).toBeGreaterThan(3);
  });

  it("never hops with reduced motion", () => {
    const frames = trigger("hop", true);
    expect(Math.min(...frames.map((f) => f.pose.body.y))).toBeGreaterThan(-1);
  });

  it("bows the head down", () => {
    const frames = run({
      ms: 2200,
      view: (t) => v({ mode: "trigger", trigger: "bow", triggerElapsed: t }),
    });
    const bend = (f: (typeof frames)[number]) =>
      f.pose["neck-lower"].r + f.pose["neck-upper"].r + f.pose.head.r;
    expect(Math.min(...frames.map(bend))).toBeLessThan(-18);
  });
});
