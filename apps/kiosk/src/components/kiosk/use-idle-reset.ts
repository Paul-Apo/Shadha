"use client";

import { useEffect } from "react";
import { createIdleTimer, idleResetMs } from "@/lib/idle-timer";
import { VOICE_ACTIVITY_EVENT } from "@/voice/activity";
import { useKiosk, useKioskStore } from "./KioskProvider";

const ACTIVITY_EVENTS = ["pointerdown", "keydown", "wheel", VOICE_ACTIVITY_EVENT] as const;

/** While a visit is open, any touch restarts the countdown; when it runs out the visit ends. */
export function useIdleReset(timeoutMs = idleResetMs()): void {
  const { visit } = useKiosk();
  const visiting = useKioskStore((s) => s.view.name !== "attract");

  useEffect(() => {
    if (!visiting) return;
    const timer = createIdleTimer(timeoutMs, () => visit.end());
    const touch = () => timer.touch();
    timer.touch();
    for (const e of ACTIVITY_EVENTS)
      window.addEventListener(e, touch, { capture: true, passive: true });
    return () => {
      timer.stop();
      for (const e of ACTIVITY_EVENTS) window.removeEventListener(e, touch, { capture: true });
    };
  }, [visiting, timeoutMs, visit]);
}
