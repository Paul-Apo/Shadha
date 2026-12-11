import type { Emotion } from "@shada/shared";

export const TRIGGERS = ["greet", "hop", "bow"] as const;
export type Trigger = (typeof TRIGGERS)[number];

/** What drives the camel right now, highest priority first. */
export type CamelMode = "trigger" | "talking" | "listening" | "emotion" | "idle";

export interface ControllerOptions {
  /** An emotion stays on screen at least this long, so faces never flicker. */
  minDisplayMs: number;
  /** An emotion not refreshed for this long falls back to idle. */
  idleAfterMs: number;
  /** How long each trigger plays. */
  triggerMs: Record<Trigger, number>;
  /** Triggers waiting beyond this are dropped (oldest kept). */
  maxQueue: number;
}

export const DEFAULT_CONTROLLER_OPTIONS: ControllerOptions = {
  minDisplayMs: 1200,
  idleAfterMs: 6000,
  triggerMs: { greet: 1200, hop: 900, bow: 2200 },
  maxQueue: 3,
};

export interface ControllerState {
  /** The emotion on screen. */
  shown: Emotion;
  shownSince: number;
  /** Asked for while the current one hasn't had its minimum time yet. */
  pending: Emotion | null;
  /** Last time the shown (or pending) emotion was asked for. */
  refreshedAt: number;
  talking: boolean;
  listening: boolean;
  active: { trigger: Trigger; startedAt: number } | null;
  queue: Trigger[];
}

export type ControllerEvent =
  | { type: "emotion"; emotion: Emotion }
  | { type: "talking"; value: boolean }
  | { type: "listening"; value: boolean }
  | { type: "trigger"; trigger: Trigger }
  | { type: "tick" };

export function initialState(now: number, emotion: Emotion = "idle"): ControllerState {
  return {
    shown: emotion,
    shownSince: now,
    pending: null,
    refreshedAt: now,
    talking: false,
    listening: false,
    active: null,
    queue: [],
  };
}

function settle(state: ControllerState, now: number, o: ControllerOptions): ControllerState {
  let s = state;
  // Finish the playing trigger and start the next queued one.
  if (s.active && now - s.active.startedAt >= o.triggerMs[s.active.trigger]) {
    const [next, ...rest] = s.queue;
    s = { ...s, active: next ? { trigger: next, startedAt: now } : null, queue: rest };
  }
  const held = now - s.shownSince >= o.minDisplayMs;
  if (s.pending && held) {
    s = { ...s, shown: s.pending, shownSince: now, pending: null };
  } else if (!s.pending && s.shown !== "idle" && held && now - s.refreshedAt >= o.idleAfterMs) {
    s = { ...s, shown: "idle", shownSince: now };
  }
  return s;
}

/** The pure state machine: apply one event at time `now`. */
export function reduce(
  state: ControllerState,
  event: ControllerEvent,
  now: number,
  o: ControllerOptions = DEFAULT_CONTROLLER_OPTIONS,
): ControllerState {
  let s = state;
  switch (event.type) {
    case "emotion": {
      s = { ...s, refreshedAt: now };
      if (event.emotion === s.shown) s = { ...s, pending: null };
      else if (now - s.shownSince >= o.minDisplayMs) {
        s = { ...s, shown: event.emotion, shownSince: now, pending: null };
      } else s = { ...s, pending: event.emotion };
      break;
    }
    case "talking":
      s = { ...s, talking: event.value };
      break;
    case "listening":
      s = { ...s, listening: event.value };
      break;
    case "trigger":
      if (!s.active) s = { ...s, active: { trigger: event.trigger, startedAt: now } };
      else if (s.queue.length < o.maxQueue) s = { ...s, queue: [...s.queue, event.trigger] };
      break;
    case "tick":
      break;
  }
  return settle(s, now, o);
}

export interface ControllerView {
  mode: CamelMode;
  emotion: Emotion;
  talking: boolean;
  listening: boolean;
  trigger: Trigger | null;
  /** Milliseconds since the trigger started. */
  triggerElapsed: number;
}

/** What the engine should show at time `now`. */
export function view(state: ControllerState, now: number): ControllerView {
  const mode: CamelMode = state.active
    ? "trigger"
    : state.talking
      ? "talking"
      : state.listening
        ? "listening"
        : state.shown !== "idle"
          ? "emotion"
          : "idle";
  return {
    mode,
    emotion: state.shown,
    talking: state.talking,
    listening: state.listening,
    trigger: state.active?.trigger ?? null,
    triggerElapsed: state.active ? now - state.active.startedAt : 0,
  };
}

/** A small stateful wrapper around `reduce` for the engine. */
export function createController(now: number, options: Partial<ControllerOptions> = {}) {
  const o = { ...DEFAULT_CONTROLLER_OPTIONS, ...options };
  let state = initialState(now);
  return {
    send(event: ControllerEvent, at: number): ControllerView {
      state = reduce(state, event, at, o);
      return view(state, at);
    },
    get state(): ControllerState {
      return state;
    },
  };
}
export type Controller = ReturnType<typeof createController>;
