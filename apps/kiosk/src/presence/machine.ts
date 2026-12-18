import { closest, toLookAt, type Face } from "./geometry";
import type { PresenceSettings } from "./settings";

export type PresenceEvent = "notice" | "goodbye";

/**
 * watching: nobody near · dwelling: someone near and facing, not long enough yet · noticed: the
 * camel invited them, the visit is starting · visiting: a visit is open · cooldown: a visit just
 * ended, so nobody is invited for a while.
 */
export type PresencePhase = "watching" | "dwelling" | "noticed" | "visiting" | "cooldown";

export interface PresenceInput {
  now: number;
  /** This frame's faces: positions and sizes only. */
  faces: readonly Face[];
  /** True while a visit is open (any screen but the welcome screen). */
  visiting: boolean;
  /** True while the talk button is held: someone is clearly there. */
  listening: boolean;
}

export interface PresenceState {
  phase: PresencePhase;
  /** Someone is near the screen (the closest face, with short gaps forgiven). */
  present: boolean;
  /** The face being followed, if any. */
  tracked: Face | null;
  /** Where the camel should look, while it pays attention to someone; null means ahead. */
  lookAt: { x: number; y: number } | null;
  /** How long the current person has been standing near and facing, for the lab. */
  dwellMs: number;
  /** What the camel should do now; each event is reported once. */
  events: PresenceEvent[];
}

/** Faces this much smaller than "near" still count as present once someone is being followed. */
const KEEP = 0.6;
/** If a visit hasn't opened this long after an invitation, give up and cool down. */
const NOTICE_TIMEOUT_MS = 5000;

/**
 * Decides, from a stream of face positions, when the camel notices a visitor, who it follows,
 * and when it says goodbye. Pure: no camera, no timers, no images.
 */
export function createPresenceMachine(initial: PresenceSettings) {
  let s = initial;
  let phase: PresencePhase = "watching";
  let tracked: Face | null = null;
  let lastSeen = -Infinity;
  let wasVisiting = false;
  let dwell: { since: number; x: number; y: number } | null = null;
  let lastQualified = -Infinity;
  let noticedAt = -Infinity;
  let cooldownUntil = -Infinity;
  let seenThisVisit = false;
  let saidGoodbye = false;

  return {
    setSettings(next: PresenceSettings) {
      s = next;
    },

    step({ now, faces, visiting, listening }: PresenceInput): PresenceState {
      const events: PresenceEvent[] = [];
      const face = closest(faces);

      // Presence: the closest face, forgiving short gaps in detection.
      if (face && face.size >= s.nearSize * KEEP) {
        tracked = face;
        lastSeen = now;
      } else if (now - lastSeen > s.graceMs) {
        tracked = null;
      }
      const present = tracked !== null;

      // Visits opening and closing, whoever opened them (the camera or a tap).
      if (visiting && !wasVisiting) {
        phase = "visiting";
        seenThisVisit = present;
        saidGoodbye = false;
        dwell = null;
      } else if (!visiting && wasVisiting) {
        phase = "cooldown";
        cooldownUntil = now + s.cooldownMs;
      }
      wasVisiting = visiting;

      if (phase === "noticed" && now - noticedAt > NOTICE_TIMEOUT_MS) {
        phase = "cooldown";
        cooldownUntil = now + s.cooldownMs;
      }
      if (phase === "cooldown" && now >= cooldownUntil) phase = "watching";

      if (phase === "visiting") {
        if (present) seenThisVisit = true;
        // Only say goodbye to someone the camera actually saw, and never while they hold Talk.
        if (
          seenThisVisit &&
          !present &&
          !listening &&
          !saidGoodbye &&
          now - lastSeen >= s.leaveMs
        ) {
          events.push("goodbye");
          saidGoodbye = true;
        }
      }

      // Inviting: only from the welcome screen, never over a conversation.
      if (phase === "watching" || phase === "dwelling") {
        const qualifies = face !== null && face.size >= s.nearSize && face.turn <= s.facingMax;
        if (qualifies) {
          lastQualified = now;
          // Someone walking past drifts across the frame: start counting again.
          if (!dwell || Math.hypot(face.x - dwell.x, face.y - dwell.y) > s.maxDrift) {
            dwell = { since: now, x: face.x, y: face.y };
          }
          phase = "dwelling";
          if (now - dwell.since >= s.dwellMs) {
            events.push("notice");
            phase = "noticed";
            noticedAt = now;
            dwell = null;
          }
        } else if (now - lastQualified > s.graceMs) {
          dwell = null;
          phase = "watching";
        }
      }

      const attending = phase === "noticed" || phase === "visiting";
      return {
        phase,
        present,
        tracked,
        lookAt: attending && tracked ? toLookAt(tracked, s.mirror) : null,
        dwellMs: dwell ? now - dwell.since : 0,
        events,
      };
    },
  };
}
