import type { Emotion } from "@shada/shared";
import type { KioskState, View } from "./store";

/** App moments the camel reacts to. */
export type CamelCue = "start" | "product" | "added" | "askMaker" | "checkout" | "done" | "reset";

export type CamelTrigger = "greet" | "hop" | "bow";

export interface Direction {
  emotion: Emotion;
  trigger?: CamelTrigger;
}

/**
 * The client's default emotion for each moment, so the camel never looks frozen.
 * The AI (Stage 5) can override it through the director's `express`.
 */
export const DIRECTIONS: Record<CamelCue, Direction> = {
  start: { emotion: "happy", trigger: "greet" },
  product: { emotion: "curious" },
  added: { emotion: "excited", trigger: "hop" },
  askMaker: { emotion: "serious" },
  checkout: { emotion: "happy" },
  done: { emotion: "idle", trigger: "bow" },
  reset: { emotion: "idle" },
};

/** The parts of the kiosk state the camel watches. */
export interface Snapshot {
  view: View["name"];
  productId: string | null;
  toastKey: number | null;
}

export function snapshot(state: Pick<KioskState, "view" | "toast">): Snapshot {
  return {
    view: state.view.name,
    productId: state.view.name === "product" ? state.view.productId : null,
    toastKey: state.toast?.key ?? null,
  };
}

/** The moments between two states of the kiosk, in the order the camel should play them. */
export function cuesBetween(prev: Snapshot, next: Snapshot): CamelCue[] {
  if (prev.view !== "attract" && next.view === "attract") {
    // "Done" on the slip ends the visit with a bow; anything else (the idle reset) quietly.
    return [prev.view === "handoff" ? "done" : "reset"];
  }
  const cues: CamelCue[] = [];
  if (prev.view === "attract" && next.view !== "attract") cues.push("start");
  if (next.view === "product" && next.productId !== prev.productId) cues.push("product");
  if (next.toastKey !== null && next.toastKey !== prev.toastKey) cues.push("added");
  if (next.view === "handoff" && prev.view !== "handoff") cues.push("checkout");
  return cues;
}

/** Playful moments on the attract screen, taken in turn about every 20 s. */
export const ATTRACT_EVERY_MS = 20_000;
export const MOMENT_MS = 2_500;
export const ATTRACT_MOMENTS = [
  // A peek toward the screen.
  { name: "peek", emotion: "curious" },
  // A shake that sets the tassels swinging.
  { name: "tassels", emotion: "excited" },
  // A slow blink and a smile.
  { name: "smile", emotion: "happy" },
] as const satisfies readonly { name: string; emotion: Emotion }[];
