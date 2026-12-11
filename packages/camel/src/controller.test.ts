import { describe, expect, it } from "vitest";
import {
  DEFAULT_CONTROLLER_OPTIONS as O,
  createController,
  initialState,
  reduce,
  view,
} from "./controller.js";

describe("controller priorities", () => {
  it("orders trigger > talking > listening > emotion > idle", () => {
    const c = createController(0);
    expect(c.send({ type: "tick" }, 0).mode).toBe("idle");
    expect(c.send({ type: "emotion", emotion: "happy" }, 2000).mode).toBe("emotion");
    expect(c.send({ type: "listening", value: true }, 2100).mode).toBe("listening");
    expect(c.send({ type: "talking", value: true }, 2200).mode).toBe("talking");
    const v = c.send({ type: "trigger", trigger: "greet" }, 2300);
    expect(v).toMatchObject({
      mode: "trigger",
      trigger: "greet",
      emotion: "happy",
      talking: true,
      listening: true,
    });
    expect(c.send({ type: "tick" }, 2300 + O.triggerMs.greet).mode).toBe("talking");
    expect(c.send({ type: "talking", value: false }, 3600).mode).toBe("listening");
    expect(c.send({ type: "listening", value: false }, 3700).mode).toBe("emotion");
  });
});

describe("minimum display time", () => {
  it("holds an emotion for 1.2 s and then shows the latest request", () => {
    let s = initialState(0);
    s = reduce(s, { type: "emotion", emotion: "happy" }, 2000);
    s = reduce(s, { type: "emotion", emotion: "curious" }, 2300);
    s = reduce(s, { type: "emotion", emotion: "serious" }, 2600);
    expect(view(s, 2600).emotion).toBe("happy");
    s = reduce(s, { type: "tick" }, 2000 + O.minDisplayMs - 1);
    expect(s.shown).toBe("happy");
    s = reduce(s, { type: "tick" }, 2000 + O.minDisplayMs);
    expect(s.shown).toBe("serious");
    expect(s.pending).toBeNull();
  });

  it("drops a pending change when the shown emotion is asked for again", () => {
    let s = reduce(initialState(0), { type: "emotion", emotion: "happy" }, 2000);
    s = reduce(s, { type: "emotion", emotion: "laugh" }, 2100);
    s = reduce(s, { type: "emotion", emotion: "happy" }, 2200);
    s = reduce(s, { type: "tick" }, 4000);
    expect(s.shown).toBe("happy");
  });
});

describe("auto-return to idle", () => {
  it("returns to idle after 6 s without a refresh", () => {
    let s = reduce(initialState(0), { type: "emotion", emotion: "excited" }, 2000);
    expect(s.shown).toBe("excited");
    s = reduce(s, { type: "tick" }, 2000 + O.idleAfterMs - 1);
    expect(s.shown).toBe("excited");
    s = reduce(s, { type: "tick" }, 2000 + O.idleAfterMs);
    expect(s.shown).toBe("idle");
  });

  it("a refresh keeps the emotion", () => {
    let s = reduce(initialState(0), { type: "emotion", emotion: "happy" }, 2000);
    s = reduce(s, { type: "emotion", emotion: "happy" }, 7000);
    s = reduce(s, { type: "tick" }, 12_000);
    expect(s.shown).toBe("happy");
    s = reduce(s, { type: "tick" }, 13_000);
    expect(s.shown).toBe("idle");
  });
});

describe("trigger queue", () => {
  it("plays triggers one after another in order", () => {
    const c = createController(0);
    c.send({ type: "trigger", trigger: "greet" }, 0);
    c.send({ type: "trigger", trigger: "hop" }, 100);
    c.send({ type: "trigger", trigger: "bow" }, 200);
    expect(c.state.queue).toEqual(["hop", "bow"]);
    expect(c.send({ type: "tick" }, O.triggerMs.greet).trigger).toBe("hop");
    const t = O.triggerMs.greet + O.triggerMs.hop;
    expect(c.send({ type: "tick" }, t).trigger).toBe("bow");
    expect(c.send({ type: "tick" }, t + O.triggerMs.bow)).toMatchObject({
      trigger: null,
      mode: "idle",
    });
  });

  it("drops triggers beyond the queue limit", () => {
    const c = createController(0);
    for (let i = 0; i < 10; i++) c.send({ type: "trigger", trigger: "hop" }, i);
    expect(c.state.queue).toHaveLength(O.maxQueue);
  });

  it("reports elapsed time for the playing trigger", () => {
    const c = createController(0);
    c.send({ type: "trigger", trigger: "bow" }, 500);
    expect(c.send({ type: "tick" }, 1300).triggerElapsed).toBe(800);
  });
});
