/** Space or the KeyboardEvent.code sent by an optional USB button. */
export const PTT_KEY = process.env.NEXT_PUBLIC_PUSH_TO_TALK_KEY || "Space";
/** Shorter holds are accidental taps: nothing is sent. */
export const MIN_AUDIO_MS = 400;

export type Phase = "ready" | "listening" | "thinking" | "speaking";
export type PressEnd = "commit" | "clear" | null;

/** Owns the mic gate. Each input source must release before a second turn can start. */
export function createPushToTalk(now: () => number = () => performance.now()) {
  const pressed = new Set<string>();
  let phase: Phase = "ready";
  let startedAt: number | null = null;
  return {
    press(source: string) {
      pressed.add(source);
    },
    release(source: string) {
      pressed.delete(source);
    },
    clear() {
      pressed.clear();
    },
    setPhase(next: Phase) {
      phase = next;
    },
    phase: () => phase,
    held: () => pressed.size > 0,
    sync(connected: boolean): PressEnd {
      if (connected && phase === "ready" && pressed.size) {
        startedAt = now();
        phase = "listening";
      } else if (phase === "listening" && (!connected || !pressed.size)) {
        const commit = connected && startedAt !== null && now() - startedAt >= MIN_AUDIO_MS;
        startedAt = null;
        phase = commit ? "thinking" : "ready";
        return commit ? "commit" : "clear";
      }
      return null;
    },
  };
}
