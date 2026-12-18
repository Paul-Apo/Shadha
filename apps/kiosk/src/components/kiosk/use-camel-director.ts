"use client";

import type { CamelHandle } from "@shada/camel";
import type { Emotion } from "@shada/shared";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  ATTRACT_EVERY_MS,
  ATTRACT_MOMENTS,
  DIRECTIONS,
  MOMENT_MS,
  cuesBetween,
  snapshot,
  type CamelCue,
  type CamelTrigger,
} from "@/lib/camel-direction";
import { useKiosk, useKioskStore } from "./KioskProvider";

export interface CamelDirector {
  emotion: Emotion;
  /** The last moment or trigger the director acted on (shown as data attributes for tests). */
  lastCue: string | null;
  lastTrigger: CamelTrigger | null;
  /** Callback ref for the <Camel/> on whichever screen is showing. */
  attach(handle: CamelHandle | null): void;
  /** A component reports a moment the store can't see, such as the "ask the maker" fallback. */
  cue(cue: CamelCue): void;
  /** Sets an emotion directly (and optionally plays a trigger): the hook the AI will use. */
  express(emotion: Emotion, trigger?: CamelTrigger): void;
  /** The camera saw someone stop: ears up and a blink, on whichever camel is showing. */
  notice(): void;
  /** A slow, respectful bow, when the camera brings someone to the camel. */
  bow(): void;
}

interface Shown {
  emotion: Emotion;
  lastCue: string | null;
  lastTrigger: CamelTrigger | null;
  /** Bumped on every change, so queued triggers play after the next commit. */
  version: number;
}

/**
 * The one place that decides the camel's emotion from what happens in the kiosk.
 * Use it once (in <Kiosk/>) and share it through <CamelDirectorContext/>.
 */
export function useCamelDirector(): CamelDirector {
  const { store } = useKiosk();
  const camel = useRef<CamelHandle | null>(null);
  const pending = useRef<CamelTrigger[]>([]);
  const override = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const deferredCue = useRef<CamelCue | null>(null);
  const [shown, setShown] = useState<Shown>({
    emotion: "idle",
    lastCue: null,
    lastTrigger: null,
    version: 0,
  });

  const show = useCallback((emotion: Emotion, label: string, trigger?: CamelTrigger) => {
    if (trigger) pending.current.push(trigger);
    setShown((s) => ({
      emotion,
      lastCue: label,
      lastTrigger: trigger ?? s.lastTrigger,
      version: s.version + 1,
    }));
  }, []);

  const stopOverride = useCallback(() => {
    clearTimeout(override.current);
    override.current = undefined;
    deferredCue.current = null;
  }, []);

  const cue = useCallback(
    (c: CamelCue) => {
      if (c === "reset" || c === "done" || c === "checkout") stopOverride();
      if (override.current !== undefined) {
        deferredCue.current = c;
        return;
      }
      const d = DIRECTIONS[c];
      show(d.emotion, c, d.trigger);
    },
    [show, stopOverride],
  );

  const express = useCallback(
    (emotion: Emotion, trigger?: CamelTrigger) => {
      clearTimeout(override.current);
      show(emotion, `express:${emotion}`, trigger);
      override.current = setTimeout(() => {
        const next = deferredCue.current;
        stopOverride();
        if (next) cue(next);
        else show("idle", "idle");
      }, MOMENT_MS);
    },
    [cue, show, stopOverride],
  );
  useEffect(() => stopOverride, [stopOverride]);

  // Watch the kiosk for its moments.
  useEffect(() => {
    let prev = snapshot(store.getState());
    return store.subscribe((state) => {
      const next = snapshot(state);
      for (const c of cuesBetween(prev, next)) cue(c);
      prev = next;
    });
  }, [store, cue]);

  // Triggers play once the screen that shows the camel has rendered, so the ref is the live camel.
  useEffect(() => {
    const triggers = pending.current.splice(0);
    for (const t of triggers) camel.current?.[t]();
  }, [shown.version]);

  // On the attract screen, a playful moment about every 20 s.
  const attract = useKioskStore((s) => s.view.name === "attract");
  useEffect(() => {
    if (!attract) return;
    let turn = 0;
    let back: ReturnType<typeof setTimeout> | undefined;
    const every = setInterval(() => {
      const moment = ATTRACT_MOMENTS[turn % ATTRACT_MOMENTS.length] ?? ATTRACT_MOMENTS[0];
      turn += 1;
      show(moment.emotion, `attract:${moment.name}`);
      back = setTimeout(() => show("idle", "attract:idle"), MOMENT_MS);
    }, ATTRACT_EVERY_MS);
    return () => {
      clearInterval(every);
      clearTimeout(back);
    };
  }, [attract, show]);

  const attach = useCallback((handle: CamelHandle | null) => {
    camel.current = handle;
  }, []);
  const notice = useCallback(() => camel.current?.notice(), []);
  const bow = useCallback(() => camel.current?.bow(), []);

  return useMemo(
    () => ({
      emotion: shown.emotion,
      lastCue: shown.lastCue,
      lastTrigger: shown.lastTrigger,
      attach,
      cue,
      express,
      notice,
      bow,
    }),
    [shown, attach, cue, express, notice, bow],
  );
}

export const CamelDirectorContext = createContext<CamelDirector | null>(null);

export function useCamelDirection(): CamelDirector | null {
  return useContext(CamelDirectorContext);
}

/** Reports a moment to the director when a component appears (a no-op without a director). */
export function useCamelCue(cue: CamelCue): void {
  const director = useCamelDirection();
  const report = director?.cue;
  useEffect(() => {
    report?.(cue);
  }, [report, cue]);
}
