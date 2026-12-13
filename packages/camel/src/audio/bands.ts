/**
 * How bright a voice sounds: the high band's share of the energy in the low and high bands of a
 * spectrum in dB (AnalyserNode.getFloatFrequencyData). Null when there is too little to judge.
 */
export function bandBrightness(spectrumDb: ArrayLike<number>, sampleRate: number): number | null {
  const binHz = sampleRate / 2 / spectrumDb.length;
  const energy = (fromHz: number, toHz: number) => {
    let sum = 0;
    const end = Math.min(spectrumDb.length - 1, Math.floor(toHz / binHz));
    for (let i = Math.max(0, Math.floor(fromHz / binHz)); i <= end; i++) {
      sum += 10 ** ((spectrumDb[i] ?? -200) / 10);
    }
    return sum;
  };
  const low = energy(100, 900);
  const high = energy(2000, 6000) * 4; // the high band carries far less energy; weigh it up
  const total = low + high;
  if (total < 1e-9) return null;
  return high / total;
}
