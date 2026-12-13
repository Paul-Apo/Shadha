"use client";

import { useEffect, useState } from "react";
import { DEFAULT_LEVEL_SHAPE, rms, rmsToMouth, smooth } from "./level.js";
import { bandBrightness } from "./bands.js";

export interface VoiceShape {
  /** 0–100, the voice's loudness (as useAudioLevel). */
  mouthOpen: number;
  /** 0–1, the share of the voice in the high band: bright sounds ("ee", "s") widen the lips. */
  brightness: number;
}

const SILENT: VoiceShape = { mouthOpen: 0, brightness: 0.5 };

/**
 * Like useAudioLevel, plus how bright the voice sounds, from one AnalyserNode's frequency bands:
 * the low band (about 100–900 Hz) opens the mouth, the high band (2–6 kHz) widens and lifts the
 * lips. Pass null to stop.
 */
export function useVoiceShape(stream: MediaStream | null): VoiceShape {
  const [shape, setShape] = useState<VoiceShape>(SILENT);

  useEffect(() => {
    if (!stream || stream.getAudioTracks().length === 0) {
      setShape(SILENT);
      return;
    }
    const context = new AudioContext();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    analyser.smoothingTimeConstant = 0.3;
    source.connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const spectrum = new Float32Array(analyser.frequencyBinCount);
    let level = 0;
    let bright = 0.5;
    let shown = SILENT;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const dt = now - last;
      last = now;
      analyser.getFloatTimeDomainData(samples);
      analyser.getFloatFrequencyData(spectrum);
      level = smooth(level, rmsToMouth(rms(samples), DEFAULT_LEVEL_SHAPE), dt, 30, 90);
      const b = bandBrightness(spectrum, context.sampleRate);
      if (b !== null) bright = smooth(bright, b, dt, 60, 120);
      const next = {
        mouthOpen: level < 0.5 ? 0 : Math.round(level),
        brightness: Math.round(bright * 20) / 20,
      };
      // Only re-render when something visibly changes.
      if (next.mouthOpen !== shown.mouthOpen || next.brightness !== shown.brightness) {
        shown = next;
        setShape(next);
      }
      frame = requestAnimationFrame(tick);
    });
    void context.resume();
    return () => {
      cancelAnimationFrame(frame);
      source.disconnect();
      void context.close();
    };
  }, [stream]);

  return shape;
}
