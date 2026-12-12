"use client";

import { useEffect, useRef, useState } from "react";

/** Loudness of one block of samples, 0 (silence) to 1 (full scale), on a rough dB scale. */
export function micLevel(samples: Float32Array): number {
  let sum = 0;
  for (const s of samples) sum += s * s;
  const rms = Math.sqrt(sum / Math.max(1, samples.length));
  if (rms <= 0) return 0;
  // Map -60 dBFS..0 dBFS onto 0..1, which tracks how loud a room sounds better than RMS does.
  const db = 20 * Math.log10(rms);
  return Math.min(1, Math.max(0, (db + 60) / 60));
}

/** A room this loud (about -21 dBFS) before anyone speaks makes push-to-talk unreliable. */
export const LOUD_LEVEL = 0.65;
/** It has to stay loud this long, so a single clap or shout doesn't trigger the hint. */
export const LOUD_FOR_MS = 2000;

/**
 * Says when background noise has stayed high while the visitor isn't talking. Feed it a
 * level per frame; it returns whether to show "It's loud here, tap a question instead".
 */
export function createLoudnessWatch(level = LOUD_LEVEL, forMs = LOUD_FOR_MS) {
  let since: number | null = null;
  let loud = false;
  return (value: number, now: number, talking: boolean): boolean => {
    if (talking) {
      since = null;
      return loud;
    }
    if (value >= level) {
      since ??= now;
      if (now - since >= forMs) loud = true;
    } else {
      since = null;
      // Stay quiet-ish for a moment before clearing, so the hint doesn't flicker.
      if (value < level - 0.1) loud = false;
    }
    return loud;
  };
}

/**
 * Live level of the visitor's microphone, read from a copy of the track that stays on
 * even while push-to-talk keeps the real one muted. Nothing is recorded or sent.
 */
export function useMicLevel(stream: MediaStream | null, talking: boolean) {
  const [state, setState] = useState({ level: 0, loud: false });
  const talkingRef = useRef(talking);
  useEffect(() => {
    talkingRef.current = talking;
  }, [talking]);

  useEffect(() => {
    const source = stream?.getAudioTracks()[0];
    if (!source || typeof AudioContext === "undefined") return;
    const track = source.clone();
    track.enabled = true;
    const context = new AudioContext();
    const analyser = context.createAnalyser();
    analyser.fftSize = 1024;
    context.createMediaStreamSource(new MediaStream([track])).connect(analyser);
    const samples = new Float32Array(analyser.fftSize);
    const watch = createLoudnessWatch();
    let frame = 0;
    let last = 0;
    const tick = (now: number) => {
      frame = requestAnimationFrame(tick);
      if (now - last < 66) return; // ~15 updates a second is plenty for a meter.
      last = now;
      analyser.getFloatTimeDomainData(samples);
      const level = micLevel(samples);
      const loud = watch(level, now, talkingRef.current);
      setState((s) => (Math.abs(s.level - level) < 0.02 && s.loud === loud ? s : { level, loud }));
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      track.stop();
      void context.close();
      setState({ level: 0, loud: false });
    };
  }, [stream]);

  return state;
}
