"use client";

import type { ReactNode } from "react";
import { VoiceCaptions } from "@/voice/VoicePanel";
import { useKioskStore } from "./KioskProvider";
import { CamelStage } from "./CamelStage";
import { KioskHeader } from "./KioskHeader";

/** Every screen during a visit: the header, the camel's stage, and the newspaper panel. */
export function VisitLayout({
  stage,
  children,
}: {
  stage: "wide" | "narrow";
  children: ReactNode;
}) {
  const showVoice = useKioskStore((state) =>
    ["grid", "product", "voice-maker"].includes(state.view.name),
  );
  return (
    <div className="flex size-full flex-col">
      <KioskHeader />
      <div className="flex min-h-0 flex-1">
        <CamelStage size={stage} />
        <main className="min-w-0 flex-1 overflow-y-auto overscroll-contain px-12 py-10">
          {showVoice && <VoiceCaptions compact />}
          {children}
        </main>
      </div>
    </div>
  );
}
