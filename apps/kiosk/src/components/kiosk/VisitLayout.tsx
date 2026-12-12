"use client";

import type { ReactNode } from "react";
import { VoiceCaptions } from "@/voice/VoicePanel";
import { useKioskStore } from "./KioskProvider";
import { CamelStage } from "./CamelStage";
import { KioskHeader } from "./KioskHeader";

/** Every screen during a visit: the top line, the camel's stage, and the page beside it. */
export function VisitLayout({
  stage,
  children,
  scroll = true,
}: {
  stage: "wide" | "medium" | "narrow";
  children: ReactNode;
  /** False when the page arranges its own scrolling columns. */
  scroll?: boolean;
}) {
  const showVoice = useKioskStore((state) =>
    ["grid", "product", "voice-maker"].includes(state.view.name),
  );
  return (
    <div className="flex size-full flex-col">
      <KioskHeader />
      <div className="flex min-h-0 flex-1 gap-10 ps-12 pb-8">
        <CamelStage size={stage} />
        <main
          className={
            scroll
              ? "flex min-w-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain pe-16 pt-2"
              : "flex min-w-0 flex-1 flex-col pe-16 pt-2"
          }
        >
          {showVoice && <VoiceCaptions />}
          {children}
        </main>
      </div>
    </div>
  );
}
