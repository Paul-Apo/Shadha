import { between, type Random } from "../random.js";

/**
 * A speech-like loudness pattern for testing lip-sync without audio: syllables at about
 * 4–6 per second with varying stress, short gaps between words and longer pauses between phrases.
 * Returns a function from time (ms) to mouthOpen 0–100.
 */
export function createFakeSpeech(random: Random): (now: number) => number {
  let syllableStart = 0;
  let syllableEnd = 0;
  let peak = 0;
  let wordLeft = 0;
  let phraseLeft = 0;
  return (now: number) => {
    if (now >= syllableEnd) {
      if (phraseLeft <= 0) {
        phraseLeft = Math.round(between(random, 3, 7));
        syllableStart = now + between(random, 350, 700);
      } else if (wordLeft <= 0) {
        wordLeft = Math.round(between(random, 1, 3));
        phraseLeft -= 1;
        syllableStart = now + between(random, 60, 140);
      } else {
        syllableStart = now;
      }
      wordLeft -= 1;
      syllableEnd = syllableStart + between(random, 150, 240);
      peak = between(random, 35, 100);
    }
    if (now < syllableStart) return 0;
    const p = (now - syllableStart) / (syllableEnd - syllableStart);
    return Math.round(peak * Math.sin(Math.PI * Math.min(1, Math.max(0, p))));
  };
}
