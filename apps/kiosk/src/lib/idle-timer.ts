/** How long the kiosk waits without a touch before resetting; NEXT_PUBLIC_IDLE_RESET_MS overrides. */
export const DEFAULT_IDLE_RESET_MS = 60_000;

export function idleResetMs(value = process.env.NEXT_PUBLIC_IDLE_RESET_MS): number {
  const n = Number(value);
  return Number.isInteger(n) && n >= 1_000 ? n : DEFAULT_IDLE_RESET_MS;
}

export interface IdleTimer {
  /** Restart the countdown (call on every touch). */
  touch(): void;
  stop(): void;
}

export function createIdleTimer(timeoutMs: number, onIdle: () => void): IdleTimer {
  let handle: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    if (handle !== undefined) clearTimeout(handle);
    handle = undefined;
  };
  return {
    touch() {
      stop();
      handle = setTimeout(() => {
        handle = undefined;
        onIdle();
      }, timeoutMs);
    },
    stop,
  };
}
