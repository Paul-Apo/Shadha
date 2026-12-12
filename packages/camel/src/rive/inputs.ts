import { EMOTIONS, type Emotion } from "@shada/shared";
import type { Trigger } from "../controller.js";

/** The state machine inside camel.riv and its inputs. */
export const STATE_MACHINE = "Camel_SM";
export const INPUTS = {
  emotion: "emotion",
  isListening: "isListening",
  isTalking: "isTalking",
  mouthOpen: "mouthOpen",
} as const;
export const TRIGGER_INPUTS: Record<Trigger, string> = { greet: "greet", hop: "hop", bow: "bow" };

/** The `emotion` input's number: 0 idle, 1 happy, 2 laugh, 3 excited, 4 curious, 5 serious, 6 thinking. */
export function emotionInput(emotion: Emotion): number {
  return Math.max(0, EMOTIONS.indexOf(emotion));
}

/** Opens quickly and closes a little slower, like the Motion camel's jaw. Milliseconds. */
const OPEN_MS = 45;
const CLOSE_MS = 110;

/**
 * Moves the mouth from `current` toward `target` (both 0–100) over `dtMs`,
 * so a jumpy volume level becomes a smooth jaw.
 */
export function smoothMouth(current: number, target: number, dtMs: number): number {
  const goal = Math.min(100, Math.max(0, Number.isFinite(target) ? target : 0));
  const tau = goal > current ? OPEN_MS : CLOSE_MS;
  const k = 1 - Math.exp(-Math.max(0, dtMs) / tau);
  const next = current + (goal - current) * k;
  return Math.abs(next - goal) < 0.05 ? goal : next;
}
