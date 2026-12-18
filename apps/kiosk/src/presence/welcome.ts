/** Ears up and the turn of the head settle before the bow begins (ms). */
export const BOW_AFTER_MS = 500;
/** The camel's bow takes 2.2 s: down slowly, a short hold with eyes closed, back up. */
export const BOW_MS = 2200;

export interface Welcomer {
  /** Ears up, a blink and a turn of the head. */
  notice(): void;
  /** A slow, respectful bow. */
  bow(): void;
  /** Starts the visit as a tap would; the camel's opening line follows. Skipped if it's no longer due. */
  start(): void;
  /** Still on the welcome screen, so nobody tapped in the meantime. */
  stillWaiting(): boolean;
}

/**
 * Welcomes someone who has stopped in front of the camel: it notices them, bows in respect,
 * and only then starts the visit with its opening line. Returns a cancel function.
 */
export function welcome(w: Welcomer, schedule = setTimeout, cancel = clearTimeout): () => void {
  w.notice();
  const timers = [
    schedule(() => {
      if (w.stillWaiting()) w.bow();
    }, BOW_AFTER_MS),
    schedule(() => {
      if (w.stillWaiting()) w.start();
    }, BOW_AFTER_MS + BOW_MS),
  ];
  return () => timers.forEach((t) => cancel(t));
}
