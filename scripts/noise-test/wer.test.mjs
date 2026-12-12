// node --test scripts/noise-test/wer.test.mjs
import assert from "node:assert/strict";
import { test } from "node:test";
import { fromPcm16, mix, pinkNoise, random, rms, toWav } from "./audio.mjs";
import { normalise, wordAccuracy } from "./wer.mjs";

test("word accuracy ignores case, punctuation and Arabic spelling variants", () => {
  assert.equal(wordAccuracy("What is bakhoor?", "what is Bakhoor"), 1);
  assert.equal(wordAccuracy("شو هو البخور؟", "شو هو البخور"), 1);
  assert.deepEqual(normalise("أبي هديةً"), ["ابي", "هديه"]);
  assert.equal(wordAccuracy("عندكم شي؟", "عندكم شيء؟"), 1);
});

test("word accuracy counts substitutions, drops and extra words", () => {
  assert.equal(wordAccuracy("where do i pay", "where do i play"), 0.75);
  assert.equal(wordAccuracy("where do i pay", "where pay"), 0.5);
  assert.equal(wordAccuracy("pay", "please can i pay now"), 0);
});

test("mixing hits the requested signal-to-noise ratio", () => {
  const rand = random(1);
  const speech = Float32Array.from({ length: 24_000 }, (_, i) => 0.3 * Math.sin(i / 10));
  const noise = pinkNoise(60_000, rand);
  const lead = 0;
  const mixed = mix(speech, noise, 6, lead);
  const noiseOnly = Float32Array.from(mixed, (s, i) => s - speech[i]);
  const snr = 20 * Math.log10(rms(speech) / rms(noiseOnly));
  assert.ok(Math.abs(snr - 6) < 0.2, `snr ${snr}`);
});

test("PCM in and WAV out round-trip", () => {
  const pcm = Buffer.alloc(4);
  pcm.writeInt16LE(16384, 0);
  pcm.writeInt16LE(-16384, 2);
  const samples = fromPcm16(pcm);
  assert.deepEqual(Array.from(samples), [0.5, -0.5]);
  const wav = toWav(samples);
  assert.equal(wav.toString("ascii", 0, 4), "RIFF");
  assert.equal(wav.length, 48);
});
