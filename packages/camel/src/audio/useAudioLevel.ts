"use client";

import { useEffect, useState } from "react";
import { DEFAULT_LEVEL_SHAPE, rms, rmsToMouth, smooth, type LevelShape } from "./level.js";

export interface AudioLevelOptions extends Partial<LevelShape> {
  /** Smoothing time constants in ms. */
  attackMs?: number;
  releaseMs?: number;
}

/**
 * Follows the loudness of any MediaStream (a microphone, or the voice coming back from the AI)
 * and returns it as mouthOpen, 0–100: a Web Audio AnalyserNode, smoothed RMS, a noise gate.
 * Pass null to stop. The stream's tracks are left running; their owner stops them.
 */
export function useAudioLevel(stream: MediaStream | null, options: AudioLevelOptions = {}): number {
  const [level, setLevel] = useState(0);
  const {
    floor = DEFAULT_LEVEL_SHAPE.floor,
    ceiling = DEFAULT_LEVEL_SHAPE.ceiling,
    attackMs = 30,
    releaseMs = 90,
  } = options;

  useEffect(() => {
    if (!stream || stream.getAudioTracks().length === 0) {
      setLevel(0);
      return;
    }
    const context = new AudioContext();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    source.connect(analyser);
    const buffer = new Float32Array(analyser.fftSize);
    let value = 0;
    let shown = 0;
    let last = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      analyser.getFloatTimeDomainData(buffer);
      value = smooth(
        value,
        rmsToMouth(rms(buffer), { floor, ceiling }),
        now - last,
        attackMs,
        releaseMs,
      );
      last = now;
      const rounded = value < 0.5 ? 0 : Math.round(value);
      // Only re-render when the level visibly changes.
      if (Math.abs(rounded - shown) >= 1) {
        shown = rounded;
        setLevel(rounded);
      }
      frame = requestAnimationFrame(tick);
    });
    void context.resume();
    return () => {
      cancelAnimationFrame(frame);
      source.disconnect();
      void context.close();
    };
  }, [stream, floor, ceiling, attackMs, releaseMs]);

  return level;
}
