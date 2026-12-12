// Audio helpers for the noise test: 16-bit mono PCM in, Float32 math, WAV out.

export const RATE = 24_000; // OpenAI TTS "pcm" output: 24 kHz, 16-bit, mono.

export function fromPcm16(buffer) {
  const view = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
  const out = new Float32Array(Math.floor(buffer.byteLength / 2));
  for (let i = 0; i < out.length; i++) out[i] = view.getInt16(i * 2, true) / 32768;
  return out;
}

export function toWav(samples, rate = RATE) {
  const data = Buffer.alloc(samples.length * 2);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    data.writeInt16LE(Math.round(s * 32767), i * 2);
  }
  const head = Buffer.alloc(44);
  head.write("RIFF", 0);
  head.writeUInt32LE(36 + data.length, 4);
  head.write("WAVE", 8);
  head.write("fmt ", 12);
  head.writeUInt32LE(16, 16);
  head.writeUInt16LE(1, 20); // PCM
  head.writeUInt16LE(1, 22); // mono
  head.writeUInt32LE(rate, 24);
  head.writeUInt32LE(rate * 2, 28);
  head.writeUInt16LE(2, 32);
  head.writeUInt16LE(16, 34);
  head.write("data", 36);
  head.writeUInt32LE(data.length, 40);
  return Buffer.concat([head, data]);
}

export function rms(samples) {
  let sum = 0;
  for (const s of samples) sum += s * s;
  return Math.sqrt(sum / Math.max(1, samples.length));
}

/** A small seeded generator, so every run mixes the same noise. */
export function random(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pink (1/f) noise, Paul Kellet's filter over white noise. */
export function pinkNoise(length, rand) {
  const out = new Float32Array(length);
  let b0 = 0,
    b1 = 0,
    b2 = 0,
    b3 = 0,
    b4 = 0,
    b5 = 0,
    b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = rand() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.969 * b2 + white * 0.153852;
    b3 = 0.8665 * b3 + white * 0.3104856;
    b4 = 0.55 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  return out;
}

/**
 * Crowd babble: several voices played backwards (speech-like sound with no words the
 * transcriber could pick up), each looping from a random point, summed together.
 */
export function babble(length, voices, rand) {
  const out = new Float32Array(length);
  for (const voice of voices) {
    const reversed = Float32Array.from(voice).reverse();
    const gain = 0.6 + rand() * 0.8;
    let at = Math.floor(rand() * reversed.length);
    for (let i = 0; i < length; i++) {
      out[i] += reversed[at] * gain;
      at = (at + 1) % reversed.length;
    }
  }
  return out;
}

/**
 * Speech in a noisy room: noise starts `leadSeconds` before the speech and runs past it.
 * The noise is scaled so speech RMS / noise RMS equals the SNR, measured over the speech.
 */
export function mix(speech, noise, snrDb, leadSeconds = 0.6, rate = RATE) {
  const lead = Math.round(leadSeconds * rate);
  const length = speech.length + lead * 2;
  const bed = noise.subarray(0, length);
  const gain = rms(speech) / (rms(bed) * 10 ** (snrDb / 20));
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) out[i] = bed[i] * gain;
  for (let i = 0; i < speech.length; i++) out[lead + i] += speech[i];
  let peak = 0;
  for (const s of out) peak = Math.max(peak, Math.abs(s));
  if (peak > 0.95) for (let i = 0; i < out.length; i++) out[i] *= 0.95 / peak;
  return out;
}
