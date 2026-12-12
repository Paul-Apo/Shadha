import { describe, expect, it } from "vitest";
import type { ControllerView } from "../controller.js";
import { seededRandom } from "../random.js";
import { createRig3d, emotionPose3d } from "./rig3d.js";

const view = (patch: Partial<ControllerView> = {}): ControllerView => ({
  mode: "idle",
  emotion: "idle",
  talking: false,
  listening: false,
  trigger: null,
  triggerElapsed: 0,
  ...patch,
});

/** Runs the rig for `ms` at 60 fps and returns the last pose. */
function run(input: Parameters<ReturnType<typeof createRig3d>["frame"]>[0], ms: number, start = 0) {
  const rig = createRig3d({ random: seededRandom(3), reducedMotion: false });
  let pose = rig.frame(input, start, 16);
  for (let t = start + 16; t <= start + ms; t += 16) pose = rig.frame(input, t, 16);
  return pose;
}

describe("createRig3d", () => {
  it("keeps the jaw closed when the camel is silent", () => {
    // At a chew's closed phase (sin ≤ 0), with no voice, the jaw is shut.
    const pose = run({ view: view({ talking: true }), mouthOpen: 0, dir: 1 }, 600);
    expect(pose.bones.jaw[0]).toBeCloseTo(0, 1);
  });

  it("opens the jaw with the voice, within a natural range", () => {
    const pose = run(
      { view: view({ talking: true, mode: "talking" }), mouthOpen: 100, dir: 1 },
      600,
    );
    expect(pose.bones.jaw[0]).toBeGreaterThan(10);
    expect(pose.bones.jaw[0]).toBeLessThanOrEqual(15.5);
  });

  it("blends into an emotion over about 300 ms", () => {
    const happy = view({ emotion: "happy", mode: "emotion" });
    const early = run({ view: happy, mouthOpen: 0, dir: 1 }, 48);
    const settled = run({ view: happy, mouthOpen: 0, dir: 1 }, 600);
    const target = emotionPose3d("happy", 1)["ear.L"]?.[0] ?? 0;
    expect(Math.abs(early.bones["ear.L"][0] - target)).toBeGreaterThan(Math.abs(target) * 0.3);
    // Ears settle on the held pose, give or take an ear flick.
    expect(Math.abs(settled.bones["ear.L"][0] - target)).toBeLessThan(Math.abs(target) * 0.5 + 1);
  });

  it("perks the ears forward while listening", () => {
    const pose = run(
      { view: view({ listening: true, mode: "listening" }), mouthOpen: 0, dir: 1 },
      600,
    );
    expect(pose.bones["ear.L"][0] + pose.bones["ear.R"][0]).toBeGreaterThan(30);
  });

  it("mirrors the curious lean on right-to-left screens", () => {
    expect(emotionPose3d("curious", 1).head?.[2]).toBe(
      -(emotionPose3d("curious", -1).head?.[2] ?? 0),
    );
  });

  it("lifts the camel during a hop and lowers the neck in a bow", () => {
    const hop = run(
      {
        view: view({ trigger: "hop", mode: "trigger", triggerElapsed: 450 }),
        mouthOpen: 0,
        dir: 1,
      },
      16,
    );
    expect(hop.lift).toBeGreaterThan(0.04);
    const bow = run(
      {
        view: view({ trigger: "bow", mode: "trigger", triggerElapsed: 1100 }),
        mouthOpen: 0,
        dir: 1,
      },
      16,
    );
    expect(bow.bones.neck3[0]).toBeGreaterThan(8);
  });

  it("is deterministic for a given random seed", () => {
    const input = { view: view(), mouthOpen: 0, dir: 1 as const };
    expect(run(input, 5000)).toEqual(run(input, 5000));
  });
});
