// Original 32-bar miniature in D major. Each melody cell is an eighth note.
// A zero leaves space for the previous note to ring.
const theme = [
  [74, 0, 78, 0, 81, 83],
  [81, 0, 78, 0, 76, 0],
  [74, 0, 71, 0, 74, 78],
  [76, 0, 0, 0, 69, 0],
  [71, 0, 74, 0, 79, 81],
  [78, 0, 74, 0, 71, 0],
  [73, 0, 76, 0, 74, 73],
  [74, 0, 0, 0, 0, 0],
  [78, 0, 81, 0, 86, 85],
  [83, 0, 81, 0, 78, 0],
  [79, 0, 76, 0, 79, 83],
  [81, 0, 0, 0, 76, 0],
  [74, 0, 78, 0, 81, 0],
  [83, 0, 79, 0, 76, 0],
  [78, 76, 74, 0, 73, 0],
  [74, 0, 0, 0, 0, 0],
];
const bridge = [
  [71, 0, 73, 74, 78, 0],
  [76, 0, 73, 0, 69, 0],
  [71, 0, 74, 76, 79, 0],
  [78, 0, 0, 0, 0, 0],
  [76, 0, 79, 0, 83, 0],
  [81, 0, 78, 0, 74, 0],
  [71, 0, 74, 0, 76, 78],
  [76, 0, 0, 0, 69, 0],
];
const chords = {
  D: [50, 66, 69],
  A: [45, 64, 73],
  Bm: [47, 62, 66],
  G: [43, 62, 71],
  Em: [52, 64, 67],
  Fs: [42, 61, 70],
} as const;
const harmony = [
  "D",
  "A",
  "Bm",
  "A",
  "G",
  "Bm",
  "A",
  "D",
  "D",
  "Bm",
  "Em",
  "A",
  "D",
  "Em",
  "A",
  "D",
  "Bm",
  "A",
  "G",
  "Fs",
  "Em",
  "D",
  "G",
  "A",
  "D",
  "A",
  "Bm",
  "A",
  "G",
  "Bm",
  "A",
  "D",
] as const;
const tune = [...theme, ...bridge, ...theme.slice(0, 8)];
const eighth = 30 / 84;

export function playWaltz() {
  const ctx = new AudioContext();
  const master = ctx.createGain();
  master.gain.value = 0;
  master.connect(ctx.destination);
  const timbre = ctx.createPeriodicWave(
    new Float32Array(7),
    new Float32Array([0, 1, 0.38, 0.16, 0.09, 0.03, 0.012]),
  );
  function note(pitch: number, at: number, volume: number, decay: number) {
    const source = ctx.createOscillator();
    source.setPeriodicWave(timbre);
    source.frequency.value = 440 * 2 ** ((pitch - 69) / 12);
    const level = ctx.createGain();
    level.gain.setValueAtTime(0, at);
    level.gain.linearRampToValueAtTime(volume, at + 0.016);
    level.gain.exponentialRampToValueAtTime(0.0001, at + decay);
    source.connect(level).connect(master);
    source.start(at);
    source.stop(at + decay + 0.01);
  }
  let bar = 0;
  let next = ctx.currentTime + 0.06;
  function schedule() {
    if (next < ctx.currentTime) next = ctx.currentTime + 0.05;
    while (next < ctx.currentTime + 1) {
      const chord = harmony[bar];
      const melody = tune[bar];
      if (!chord || !melody) return;
      const [bass, low, high] = chords[chord];
      note(bass, next, 0.36, 2.3);
      note(low, next + 2 * eighth, 0.17, 1.5);
      note(high, next + 4 * eighth, 0.13, 1.45);
      melody.forEach((pitch, index) => {
        if (pitch)
          note(
            pitch,
            next + index * eighth,
            index === 0 ? 0.46 : index % 2 ? 0.24 : 0.36,
            index % 2 ? 1.1 : 2,
          );
      });
      next += 6 * eighth;
      bar = (bar + 1) % tune.length;
    }
  }
  schedule();
  const timer = window.setInterval(schedule, 500);
  void ctx.resume().catch(() => {});
  return {
    volume(value: number) {
      master.gain.setTargetAtTime(value, ctx.currentTime, value < 0.05 ? 0.025 : 0.35);
    },
    stop() {
      clearInterval(timer);
      master.gain.setTargetAtTime(0, ctx.currentTime, 0.025);
      window.setTimeout(() => void ctx.close().catch(() => {}), 150);
    },
  };
}
