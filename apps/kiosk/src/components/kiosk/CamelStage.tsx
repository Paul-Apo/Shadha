"use client";

import { Camel, useVoiceShape } from "@shada/camel";
import { cx } from "@shada/ui";
import { useT } from "@/i18n/use-t";
import { usePresenceLookAt } from "@/presence/Presence";
import { useVoiceGuide } from "@/voice/VoiceGuide";
import { useCamelDirection } from "./use-camel-director";

const WIDTHS = { wide: "w-[38%]", medium: "w-[28%]", narrow: "w-[22%]", full: "w-full" } as const;

/**
 * The camel's stage: an arch drawn in hairlines over a soft pool of light. Wide on the welcome
 * screen, narrower while the visitor talks and browses. It sits at the inline start, so it moves
 * to the right in Arabic; the camel's artwork isn't mirrored, only its lean (which follows the
 * page direction).
 */
export function CamelStage({ size, className }: { size: keyof typeof WIDTHS; className?: string }) {
  const t = useT();
  const director = useCamelDirection();
  const attach = director?.attach;
  const guide = useVoiceGuide();
  const talking = guide?.phase === "speaking";
  const voice = useVoiceShape(talking ? (guide?.stream ?? null) : null);
  const lookAt = usePresenceLookAt();
  const emotion = director?.lastCue?.startsWith("express:")
    ? director.emotion
    : guide?.phase === "thinking"
      ? "thinking"
      : (director?.emotion ?? "idle");
  return (
    <section
      aria-label={t("camel.label")}
      className={cx("relative shrink-0 transition-[width] motion-slow", WIDTHS[size], className)}
    >
      <div aria-hidden="true" className="absolute inset-x-4 top-0 bottom-0">
        <div className="absolute inset-0 rounded-t-round bg-surface/70" />
        <div className="absolute inset-0 rounded-t-round bg-radial-[at_50%_85%] from-canvas/0 via-canvas/0 to-sunken/60" />
        <div className="absolute inset-x-2 top-2 bottom-0 rounded-t-round hairline border-gold/70" />
        <div className="absolute inset-x-8 bottom-5 h-px bg-gold/60" />
      </div>
      {director ? (
        // Never catches touches, and sized from its box, so it can't move the layout.
        <div
          data-slot="camel"
          data-camel-emotion={emotion}
          data-camel-cue={director.lastCue ?? ""}
          data-camel-trigger={director.lastTrigger ?? ""}
          className="pointer-events-none absolute inset-x-[8%] top-[8%] bottom-6 flex items-end justify-center [container-type:size]"
        >
          <Camel
            ref={attach}
            emotion={emotion}
            isListening={guide?.phase === "listening"}
            isTalking={talking}
            mouthOpen={voice.mouthOpen}
            voiceBrightness={voice.brightness}
            lookAt={lookAt}
            size="min(100cqh, 112.5cqw)"
          />
        </div>
      ) : null}
    </section>
  );
}
