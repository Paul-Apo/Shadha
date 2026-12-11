/** A random source returning numbers in [0, 1). Injected so animation timing is reproducible in tests. */
export type Random = () => number;

/** Small, fast seeded generator (mulberry32). The same seed always gives the same sequence. */
export function seededRandom(seed: number): Random {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A value between min and max. */
export function between(random: Random, min: number, max: number): number {
  return min + (max - min) * random();
}
