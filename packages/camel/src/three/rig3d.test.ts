import { describe, expect, it } from "vitest";
import type { ControllerView } from "../controller.js";
import { seededRandom } from "../random.js";
import { LOOK_YAW_MAX, createRig3d, emotionPose3d, type Pose3d } from "./rig3d.js";

const view = (patch: Partial<ControllerView> = {}): ControllerView => ({
  mode: "idle",
  emotion: "idle",
  talking: false,
  listening: false,
  trigger: null,
  triggerElapsed: 0,
  ...patch,
});

type Input = Parameters<ReturnType<typeof createRig3d>["frame"]>[0];
const input = (patch: Partial<Input> = {}): Input => ({
  view: view(),
  mouthOpen: 0,
  dir: 1,
  cameraTurn: 46,
  ...patch,
});

/** Runs the rig for `ms` at 60 fps and returns every pose. */
function run(inp: Input | ((t: number) => Input), ms: number, seed = 3): Pose3d[] {
  const rig = createRig3d({ random: seededRandom(seed), reducedMotion: false });
  const poses: Pose3d[] = [];
  for (let t = 0; t <= ms; t += 16)
    poses.push(rig.frame(typeof inp === "function" ? inp(t) : inp, t, 16));
  return poses;
}
const last = (poses: Pose3d[]) => poses[poses.length - 1] as Pose3d;
const totalYaw = ({ bones }: Pose3d) =>
  bones.head[1] +
  bones.neck0[1] +
  bones.neck1[1] +
  bones.neck2[1] +
  bones.neck3[1] +
  bones.neck4[1];

describe("createRig3d", () => {
  it("faces the visitor over a turned body in either layout", () => {
    for (const dir of [1, -1] as const) {
      for (const listening of [true, false]) {
        const poses = run(
          input({
            dir,
            cameraTurn: -30,
            view: view({ listening, talking: !listening, emotion: "curious" }),
          }),
          1000,
        );
        for (const { bones } of poses) {
          const yaw =
            bones.head[1] +
            bones.neck0[1] +
            bones.neck1[1] +
            bones.neck2[1] +
            bones.neck3[1] +
            bones.neck4[1];
          expect(30 + yaw - 28).toBeCloseTo(0);
        }
      }
    }
  });
  it("keeps the mouth shut when the camel is silent", () => {
    const pose = last(run(input({ view: view({ talking: true, mode: "talking" }) }), 600));
    expect(pose.bones.jaw[0]).toBeCloseTo(0, 1);
    expect(pose.morphs.mouth_open).toBeCloseTo(0, 2);
  });

  it("opens the jaw and lips with the voice, within a natural range", () => {
    const pose = last(
      run(input({ view: view({ talking: true, mode: "talking" }), mouthOpen: 100 }), 600),
    );
    expect(pose.bones.jaw[0]).toBeGreaterThan(10);
    expect(pose.bones.jaw[0]).toBeLessThanOrEqual(21);
    expect(pose.morphs.mouth_open).toBeGreaterThan(0.6);
  });

  it("widens the lips on bright sounds", () => {
    const talking = view({ talking: true, mode: "talking" });
    const dark = last(run(input({ view: talking, mouthOpen: 80, brightness: 0.1 }), 600));
    const bright = last(run(input({ view: talking, mouthOpen: 80, brightness: 0.9 }), 600));
    expect(bright.morphs.lips_wide).toBeGreaterThan(dark.morphs.lips_wide + 0.3);
  });

  it("wobbles a lip on syllable peaks", () => {
    const talking = view({ talking: true, mode: "talking" });
    // A voice going up and down five times a second.
    const poses = run(
      (t) => input({ view: talking, mouthOpen: 50 + 50 * Math.sin((t / 1000) * Math.PI * 2 * 5) }),
      2000,
    );
    const wobble = Math.max(
      ...poses.map((p) => p.morphs.lip_wobble_left + p.morphs.lip_wobble_right),
    );
    expect(wobble).toBeGreaterThan(0.3);
  });

  it("blinks every few seconds", () => {
    const poses = run(input(), 12000);
    const blinks = poses.filter(
      (p, i) => p.morphs.blink > 0.9 && (poses[i - 1]?.morphs.blink ?? 0) <= 0.9,
    );
    expect(blinks.length).toBeGreaterThanOrEqual(2);
  });

  it("blends into an emotion over about 300 ms", () => {
    const happy = input({ view: view({ emotion: "happy", mode: "emotion" }) });
    const target = emotionPose3d("happy", 1).morphs?.happy_squint ?? 0;
    expect(last(run(happy, 48)).morphs.happy_squint).toBeLessThan(target * 0.7);
    expect(last(run(happy, 600)).morphs.happy_squint).toBeGreaterThan(target * 0.9);
  });

  it("makes the laugh unmistakable: the mouth bursts open again and again", () => {
    const poses = run(input({ view: view({ emotion: "laugh", mode: "emotion" }) }), 3000);
    const open = poses.map((p) => p.morphs.mouth_open);
    let bursts = 0;
    for (let i = 1; i < open.length; i++)
      if ((open[i] ?? 0) > 0.7 && (open[i - 1] ?? 0) <= 0.7) bursts++;
    expect(bursts).toBeGreaterThanOrEqual(4);
  });

  it("perks the ears forward and pushes the camera in while listening", () => {
    const pose = last(run(input({ view: view({ listening: true, mode: "listening" }) }), 1500));
    expect(pose.bones["ear.L.0"][0] + pose.bones["ear.R.0"][0]).toBeGreaterThan(30);
    expect(pose.stage.push).toBeGreaterThan(0.02);
  });

  it("eases the listening lean in and out from the shoulders", () => {
    const listening = view({ listening: true, mode: "listening" });
    const poses = run((t) => input({ view: t >= 512 && t < 1536 ? listening : view() }), 2560);
    const idle = run(input(), 2560);
    const lean = (i: number) =>
      (poses[i]?.bones.spine2[0] ?? NaN) - (idle[i]?.bones.spine2[0] ?? NaN);

    expect(lean(32)).toBeLessThan(0.05);
    expect(lean(95)).toBeGreaterThan(2.9);
    expect(lean(95) - lean(96)).toBeLessThan(0.05);
    expect(last(poses).bones.spine2[0]).toBeCloseTo(last(idle).bones.spine2[0], 1);
  });

  it("keeps the neck steady across speech peaks", () => {
    const talking = view({ talking: true, mode: "talking" });
    const silent = run(input({ view: talking }), 1500);
    const speaking = run((t) => input({ view: talking, mouthOpen: t % 320 < 160 ? 100 : 0 }), 1500);
    expect(speaking.map((pose) => pose.bones.neck4)).toEqual(
      silent.map((pose) => pose.bones.neck4),
    );
  });

  it("mirrors the curious tilt on right-to-left screens", () => {
    expect(emotionPose3d("curious", 1).bones?.head?.[2]).toBe(
      -(emotionPose3d("curious", -1).bones?.head?.[2] ?? 0),
    );
  });

  it("lifts the camel during a hop, puffs sand on landing, lowers the neck in a bow", () => {
    const hop = run(
      (t) => input({ view: view({ trigger: "hop", mode: "trigger", triggerElapsed: t }) }),
      900,
    );
    expect(Math.max(...hop.map((p) => p.lift))).toBeGreaterThan(0.05);
    expect(last(hop).dust).toBe(1);
    const bow = last(
      run(input({ view: view({ trigger: "bow", mode: "trigger", triggerElapsed: 1100 }) }), 16),
    );
    expect(bow.bones.neck4[0]).toBeGreaterThan(8);
    expect(bow.morphs.blink).toBeGreaterThan(0.9);
  });

  it("is deterministic for a given random seed", () => {
    expect(last(run(input(), 5000))).toEqual(last(run(input(), 5000)));
  });

  it("turns to follow a visitor, within limits, and back to centre when they go", () => {
    const engaged = view({ listening: true });
    const centre = totalYaw(last(run(input({ cameraTurn: -30, view: engaged }), 1500)));
    const right = totalYaw(
      last(run(input({ cameraTurn: -30, view: engaged, lookAt: { x: 1, y: 0 } }), 1500)),
    );
    const left = totalYaw(
      last(run(input({ cameraTurn: -30, view: engaged, lookAt: { x: -5, y: 0 } }), 1500)),
    );
    expect(right - centre).toBeCloseTo(LOOK_YAW_MAX, 0);
    // Out-of-range positions are held at the edge.
    expect(centre - left).toBeCloseTo(LOOK_YAW_MAX, 0);
    const back = run(
      (t) =>
        input({ cameraTurn: -30, view: engaged, lookAt: t < 1500 ? { x: 1, y: 0 } : undefined }),
      6000,
    );
    expect(totalYaw(last(back))).toBeCloseTo(centre, 0);
  });

  it("follows smoothly: no frame-to-frame jumps, and ignores tiny movements", () => {
    const engaged = view({ talking: true });
    const poses = run(
      (t) =>
        input({
          cameraTurn: -30,
          view: engaged,
          // A jittery detection around a visitor who steps from the centre to the right.
          lookAt: { x: (t > 500 ? 0.6 : 0) + Math.sin(t) * 0.02, y: 0 },
        }),
      3000,
    );
    for (let i = 1; i < poses.length; i++) {
      expect(
        Math.abs(totalYaw(poses[i] as Pose3d) - totalYaw(poses[i - 1] as Pose3d)),
      ).toBeLessThan(1.5);
    }
    const settled = poses.slice(-30).map(totalYaw);
    expect(Math.max(...settled) - Math.min(...settled)).toBeLessThan(0.05);
  });

  it("lifts the nose towards a taller visitor", () => {
    const engaged = view({ listening: true });
    const pitch = (p: Pose3d) => p.bones.head[0] + p.bones.neck4[0];
    const level = pitch(last(run(input({ view: engaged, lookAt: { x: 0, y: 0 } }), 1500)));
    const up = pitch(last(run(input({ view: engaged, lookAt: { x: 0, y: 1 } }), 1500)));
    expect(up).toBeLessThan(level - 3);
  });

  it("perks its ears and blinks when it notices someone", () => {
    const rig = createRig3d({ random: seededRandom(3), reducedMotion: false });
    const base = rig.frame(input(), 0, 16);
    rig.notice(16);
    let blinked = 0;
    let ears = 0;
    for (let t = 32; t < 600; t += 16) {
      const p = rig.frame(input(), t, 16);
      blinked = Math.max(blinked, p.morphs.blink);
      ears = Math.max(ears, Math.abs(p.bones["ear.L.0"][0] - base.bones["ear.L.0"][0]));
    }
    expect(blinked).toBeGreaterThan(0.9);
    expect(ears).toBeGreaterThan(10);
  });
});
