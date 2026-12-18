import { describe, expect, it } from "vitest";
import type { Face } from "./geometry";
import { createPresenceMachine, type PresenceEvent, type PresenceState } from "./machine";
import { DEFAULT_PRESENCE } from "./settings";

const S = { ...DEFAULT_PRESENCE, dwellMs: 1500, leaveMs: 10_000, cooldownMs: 20_000 };
const FRAME_MS = 100; // 10 fps

/** A face: near and facing unless told otherwise. */
const face = (patch: Partial<Face> = {}): Face => ({
  x: 0.5,
  y: 0.4,
  size: 0.2,
  turn: 0.1,
  box: { left: 0.4, top: 0.3, width: 0.2, height: 0.25 },
  ...patch,
});

interface Frame {
  faces?: Face[];
  visiting?: boolean;
  listening?: boolean;
}

/**
 * Feeds a fake detection stream at 10 fps and plays the kiosk's part: a "notice" opens a visit.
 * Returns every state with its time.
 */
function play(
  script: (t: number, visiting: boolean) => Frame,
  ms: number,
  options: { openOnNotice?: boolean; endVisitAt?: number } = {},
) {
  const machine = createPresenceMachine(S);
  const states: Array<PresenceState & { t: number }> = [];
  let visiting = false;
  for (let t = 0; t <= ms; t += FRAME_MS) {
    if (options.endVisitAt !== undefined && t >= options.endVisitAt) visiting = false;
    const frame = script(t, visiting);
    const state = machine.step({
      now: t,
      faces: frame.faces ?? [],
      visiting: frame.visiting ?? visiting,
      listening: frame.listening ?? false,
    });
    states.push({ ...state, t });
    if (options.openOnNotice !== false && state.events.includes("notice")) visiting = true;
  }
  return states;
}
const eventsOf = (states: ReturnType<typeof play>, e: PresenceEvent) =>
  states.filter((s) => s.events.includes(e)).map((s) => s.t);

describe("presence: noticing", () => {
  it("invites someone who stops near the screen, facing it, for 1.5 s", () => {
    const states = play((t) => ({ faces: t >= 1000 ? [face()] : [] }), 4000);
    expect(eventsOf(states, "notice")).toEqual([2500]);
    expect(states.find((s) => s.t === 2000)?.phase).toBe("dwelling");
  });

  it("ignores someone too far away, or turned away", () => {
    const far = play(() => ({ faces: [face({ size: 0.08 })] }), 5000);
    const turned = play(() => ({ faces: [face({ turn: 0.6 })] }), 5000);
    expect(eventsOf(far, "notice")).toEqual([]);
    expect(eventsOf(turned, "notice")).toEqual([]);
  });

  it("doesn't call out to people walking past", () => {
    // Three people cross the frame one after another, each in view for 2 s.
    const states = play((t) => {
      const p = (t % 2000) / 2000;
      return { faces: [face({ x: 0.05 + p * 0.9 })] };
    }, 6000);
    expect(eventsOf(states, "notice")).toEqual([]);
  });

  it("forgives a flicker in detection while counting", () => {
    const states = play((t) => ({ faces: t === 800 || t === 900 ? [] : [face()] }), 2000);
    expect(eventsOf(states, "notice")).toEqual([1500]);
  });

  it("starts counting again after a real gap", () => {
    const states = play((t) => ({ faces: t >= 800 && t < 2000 ? [] : [face()] }), 4000);
    expect(eventsOf(states, "notice")).toEqual([3500]);
  });

  it("never interrupts a visit someone opened by touch", () => {
    const states = play(() => ({ faces: [face()], visiting: true }), 5000);
    expect(eventsOf(states, "notice")).toEqual([]);
  });

  it("notices only once per visit, however long they stay", () => {
    const states = play(() => ({ faces: [face()] }), 30_000);
    expect(eventsOf(states, "notice")).toEqual([1500]);
  });
});

describe("presence: crowds", () => {
  it("follows only the closest face", () => {
    const near = face({ x: 0.2, size: 0.25 });
    const behind = face({ x: 0.8, size: 0.15 });
    const states = play(() => ({ faces: [behind, near] }), 3000);
    const last = states.at(-1);
    expect(last?.tracked?.x).toBe(0.2);
    // A camera sees the visitor reversed: the picture's left is the screen's right.
    expect(last?.lookAt?.x).toBeCloseTo(0.6);
  });

  it("only looks at someone once it has noticed them", () => {
    const states = play(() => ({ faces: [face({ x: 0.2 })] }), 3000);
    expect(states.find((s) => s.t === 1000)?.lookAt).toBeNull();
    expect(states.at(-1)?.lookAt).not.toBeNull();
  });

  it("waits out the cooldown after a visit before inviting again", () => {
    const states = play(() => ({ faces: [face()] }), 40_000, { endVisitAt: 10_000 });
    const notices = eventsOf(states, "notice");
    expect(notices[0]).toBe(1500);
    // Visit ends at 10 s; cooldown to 30 s; then 1.5 s of dwelling.
    expect(notices[1]).toBe(31_500);
    expect(states.find((s) => s.t === 20_000)?.phase).toBe("cooldown");
  });

  it("cools down if an invitation doesn't open a visit", () => {
    const states = play(() => ({ faces: [face()] }), 12_000, { openOnNotice: false });
    expect(eventsOf(states, "notice")).toEqual([1500]);
    expect(states.find((s) => s.t === 8000)?.phase).toBe("cooldown");
  });
});

describe("presence: leaving", () => {
  it("says goodbye once when the visitor has been gone for 10 s", () => {
    const states = play((t) => ({ faces: t < 5000 ? [face()] : [] }), 30_000);
    // Last seen at 4.9 s.
    expect(eventsOf(states, "goodbye")).toEqual([14_900]);
  });

  it("doesn't say goodbye if they come back in time", () => {
    const states = play((t) => ({ faces: t < 5000 || t > 12_000 ? [face()] : [] }), 30_000);
    expect(eventsOf(states, "goodbye")).toEqual([]);
  });

  it("never says goodbye while someone holds Talk", () => {
    const states = play((t) => ({ faces: t < 5000 ? [face()] : [], listening: true }), 30_000);
    expect(eventsOf(states, "goodbye")).toEqual([]);
  });

  it("doesn't say goodbye to a touch visitor the camera never saw", () => {
    const states = play(() => ({ faces: [], visiting: true }), 30_000);
    expect(eventsOf(states, "goodbye")).toEqual([]);
  });

  it("keeps following a visitor who steps back a little", () => {
    const states = play(
      (t) => ({ faces: [face({ size: t > 3000 ? 0.1 : 0.2, x: t > 3000 ? 0.7 : 0.5 })] }),
      6000,
    );
    expect(states.at(-1)?.present).toBe(true);
    expect(states.at(-1)?.lookAt?.x).toBeCloseTo(-0.4);
    expect(eventsOf(states, "goodbye")).toEqual([]);
  });
});
