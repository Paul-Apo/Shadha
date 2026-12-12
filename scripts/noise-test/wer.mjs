// Word accuracy for the noise test: 1 - word error rate, after normalising both texts.

const ARABIC_MARKS = /[ً-ٰٟـ]/g; // harakat, dagger alef, tatweel

export function normalise(text) {
  return text
    .toLocaleLowerCase("en")
    .replace(ARABIC_MARKS, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .replace(/[\p{P}\p{S}]+/gu, " ")
    .split(/\s+/)
    .map((word) => word.replace(/ء$/, "")) // شيء and شي are the same word
    .filter(Boolean);
}

/** Word-level edit distance. */
export function distance(a, b) {
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    for (let j = 1; j <= b.length; j++) {
      current[j] = Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      );
    }
    previous = current;
  }
  return previous[b.length];
}

/** Word accuracy from 0 to 1 (a transcript with many extra words can't go below 0). */
export function wordAccuracy(reference, hypothesis) {
  const ref = normalise(reference);
  const hyp = normalise(hypothesis);
  if (!ref.length) return hyp.length ? 0 : 1;
  return Math.max(0, 1 - distance(ref, hyp) / ref.length);
}
