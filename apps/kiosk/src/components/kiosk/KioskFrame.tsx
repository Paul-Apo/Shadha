"use client";

import { useEffect, useState, type ReactNode } from "react";
import { PaperGrain } from "@/components/ui";

export const KIOSK_WIDTH = 1920;
export const KIOSK_HEIGHT = 1080;

function fitScale(): number {
  return Math.min(window.innerWidth / KIOSK_WIDTH, window.innerHeight / KIOSK_HEIGHT);
}

/**
 * The kiosk is laid out at a fixed 1920×1080. On the stall's screen that is 1:1;
 * on any other screen (a laptop, a preview link) the whole page is scaled to fit.
 */
export function KioskFrame({ children }: { children: ReactNode }) {
  const [scale, setScale] = useState(1);

  useEffect(() => {
    const update = () => setScale(fitScale());
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, []);

  return (
    <div className="flex h-dvh w-dvw items-center justify-center overflow-hidden bg-ink">
      <div
        className="relative isolate flex shrink-0 flex-col overflow-hidden bg-newsprint"
        style={{ width: KIOSK_WIDTH, height: KIOSK_HEIGHT, transform: `scale(${scale})` }}
      >
        {children}
        <PaperGrain className="z-50" />
      </div>
    </div>
  );
}
