"use client";

import { Camel, useAudioLevel } from "@shada/camel";
import { cx } from "@/components/ui/cx";
import { useT } from "@/i18n/use-t";
import { useVoiceGuide } from "@/voice/VoiceGuide";
import { DuneBackdrop } from "./DuneBackdrop";
import { useCamelDirection } from "./use-camel-director";

/**
 * The camel's corner of the screen: wide (~45%) while the camel is the focus,
 * narrow while the visitor browses. It sits at the inline start, so it moves to
 * the right in Arabic; the camel's artwork isn't mirrored, only its lean (which
 * follows the page direction).
 */
export function CamelStage({ size }: { size: "wide" | "narrow" }) {
  const t = useT();
  const director = useCamelDirection();
  const attach = director?.attach;
  const guide = useVoiceGuide();
  const talking = guide?.phase === "speaking";
  const mouthOpen = useAudioLevel(talking ? (guide?.stream ?? null) : null);
  const emotion = director?.lastCue?.startsWith("express:")
    ? director.emotion
    : guide?.phase === "thinking"
      ? "thinking"
      : (director?.emotion ?? "idle");
  return (
    <section
      aria-label={t("camel.label")}
      className={cx(
        "relative shrink-0 overflow-hidden border-e-[5px] border-double border-ink transition-[width] duration-500",
        size === "wide" ? "w-[45%]" : "w-[24%]",
      )}
    >
      <DuneBackdrop />
      {director ? (
        // Never catches touches, and sized from its box, so it can't move the layout.
        <div
          data-slot="camel"
          data-camel-emotion={emotion}
          data-camel-cue={director.lastCue ?? ""}
          data-camel-trigger={director.lastTrigger ?? ""}
          className="pointer-events-none absolute inset-x-[4%] top-[8%] bottom-[3%] flex items-end justify-center [container-type:size]"
        >
          <Camel
            ref={attach}
            emotion={emotion}
            isListening={guide?.phase === "listening"}
            isTalking={talking}
            mouthOpen={mouthOpen}
            size="min(100cqh, 112.5cqw)"
          />
        </div>
      ) : null}
    </section>
  );
}
