import { describe, expect, it } from "vitest";
import { closest, toFace, toLookAt } from "./geometry";
import { DEFAULT_PRESENCE, cameraEnabledByDefault, loadPresenceSettings } from "./settings";

const frame = { width: 320, height: 240 };
const eyes = (nose: number) => [
  { x: 0.45, y: 0.4 },
  { x: 0.55, y: 0.4 },
  { x: nose, y: 0.45 },
];

describe("toFace", () => {
  it("keeps only the box position, size and turn", () => {
    const f = toFace({ originX: 128, originY: 72, width: 64, height: 80 }, eyes(0.5), frame);
    expect(f).toEqual({
      x: 0.5,
      y: (72 + 40) / 240,
      size: 0.2,
      turn: 0,
      box: { left: 0.4, top: 0.3, width: 0.2, height: 80 / 240 },
    });
  });

  it("measures how far a face is turned from the nose's offset", () => {
    const turned = toFace({ originX: 0, originY: 0, width: 50, height: 50 }, eyes(0.54), frame);
    expect(turned.turn).toBeCloseTo(0.4);
  });

  it("treats a face without keypoints as turned away", () => {
    expect(toFace({ originX: 0, originY: 0, width: 50, height: 50 }, [], frame).turn).toBe(1);
  });
});

describe("closest and toLookAt", () => {
  it("picks the largest face", () => {
    const a = toFace({ originX: 0, originY: 0, width: 40, height: 40 }, eyes(0.5), frame);
    const b = toFace({ originX: 200, originY: 0, width: 90, height: 90 }, eyes(0.5), frame);
    expect(closest([a, b])).toBe(b);
    expect(closest([])).toBeNull();
  });

  it("reverses the camera's picture unless it is already mirrored", () => {
    expect(toLookAt({ x: 0.9, y: 0.5 }, false).x).toBeCloseTo(-0.8);
    expect(toLookAt({ x: 0.9, y: 0.5 }, true).x).toBeCloseTo(0.8);
    expect(toLookAt({ x: 0.5, y: 0 }, false).y).toBeCloseTo(0.6);
    expect(toLookAt({ x: -3, y: 9 }, false)).toEqual({ x: 1, y: -1 });
  });
});

describe("presence settings", () => {
  it("uses the defaults, then valid saved tuning", () => {
    expect(loadPresenceSettings(null)).toEqual(DEFAULT_PRESENCE);
    const saved = { getItem: () => JSON.stringify({ nearSize: 0.2, mirror: true }) };
    expect(loadPresenceSettings(saved)).toEqual({
      ...DEFAULT_PRESENCE,
      nearSize: 0.2,
      mirror: true,
    });
  });

  it("ignores broken or out-of-range tuning", () => {
    expect(loadPresenceSettings({ getItem: () => "{oops" })).toEqual(DEFAULT_PRESENCE);
    expect(loadPresenceSettings({ getItem: () => '{"fps":500}' })).toEqual(DEFAULT_PRESENCE);
  });

  it("keeps the camera off unless explicitly enabled", () => {
    expect(cameraEnabledByDefault(undefined)).toBe(false);
    expect(cameraEnabledByDefault("1")).toBe(false);
    expect(cameraEnabledByDefault(" TRUE ")).toBe(true);
  });
});
