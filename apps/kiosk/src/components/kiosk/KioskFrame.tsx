"use client";

import { useEffect, useState, type ReactNode } from "react";

export const KIOSK_WIDTH = 1920;
export const KIOSK_HEIGHT = 1080;

type Stage = { scale: number; width: number; height: number };

const DESIGNED: Stage = { scale: 1, width: KIOSK_WIDTH, height: KIOSK_HEIGHT };

/**
 * Scales by the tighter side, then stretches the stage along the other side so it fills the
 * window: no bands, whatever the window's shape.
 */
function fitStage(): Stage {
  const { innerWidth: w, innerHeight: h } = window;
  const scale = Math.min(w / KIOSK_WIDTH, h / KIOSK_HEIGHT);
  return { scale, width: w / scale, height: h / scale };
}

/**
 * The kiosk is laid out for 1920×1080. On the stall's screen that is 1:1; on any other
 * screen (a laptop, a browser window, a preview link) it is scaled and fills the window.
 */
export function KioskFrame({ children }: { children: ReactNode }) {
  const [stage, setStage] = useState(DESIGNED);

  useEffect(() => {
    const update = () => setStage(fitStage());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return (
    <div className="relative h-dvh w-dvw overflow-hidden bg-canvas">
      {/* Pinned to the physical top left, so Arabic (right to left) scales from the same corner. */}
      <div
        className="absolute top-0 left-0 isolate flex origin-top-left flex-col overflow-hidden bg-canvas text-ink"
        style={{
          width: stage.width,
          height: stage.height,
          transform: `scale(${stage.scale})`,
        }}
      >
        {children}
      </div>
    </div>
  );
}
