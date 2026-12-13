"use client";

import { Button, CaptionStrip, ChatBubble, Chip, Input, cx } from "@shada/ui";
import { useState } from "react";
import { useT } from "@/i18n/use-t";
import { useMicLevel } from "./mic-level";
import { TouchKeyboard } from "./TouchKeyboard";
import { useVoiceGuide, type Exchange } from "./VoiceGuide";

/** The newest exchange that has something on screen. */
export function latestTurn(exchanges: Exchange[]): Exchange | undefined {
  return exchanges.findLast((turn) => turn.heard || turn.saying);
}

/**
 * The live line: "Listening…" while the talk button is held, then what the camel heard, with
 * "Not what I said" one tap away on the newest turn.
 */
export function LiveCaption({ className }: { className?: string }) {
  const guide = useVoiceGuide();
  const t = useT();
  if (!guide) return null;
  if (guide.phase === "listening") {
    return <CaptionStrip state="listening" label={t("voice.listening")} className={className} />;
  }
  const turn = latestTurn(guide.exchanges);
  if (!turn?.heard) return null;
  return (
    <CaptionStrip
      state={guide.phase === "speaking" ? "speaking" : "heard"}
      label={t("voice.heard")}
      text={turn.heard === "…" ? t("voice.unclear") : turn.heard}
      action={
        <Chip size="compact" aria-pressed={undefined} onClick={() => guide.retract(turn.id)}>
          {t("voice.notWhatISaid")}
        </Chip>
      }
      className={className}
    />
  );
}

/** While the visitor browses: the camel's latest answer and what it heard, above the page. */
export function VoiceCaptions() {
  const guide = useVoiceGuide();
  const t = useT();
  if (!guide) return null;
  const turn = latestTurn(guide.exchanges);
  const thinking = guide.phase === "thinking";
  const showTalk = guide.phase === "speaking" || guide.phase === "listening";
  if (!turn && !thinking && !showTalk) return null;
  return (
    <section aria-live="polite" className="flex shrink-0 flex-col gap-2 pb-2">
      {thinking ? (
        <ChatBubble from="camel" label={t("voice.shada")} pending />
      ) : turn?.saying ? (
        <ChatBubble from="camel" label={t("voice.shada")}>
          <span className="sr-only">{t("voice.saying")} </span>
          <bdi className="line-clamp-3">{turn.saying}</bdi>
        </ChatBubble>
      ) : null}
      {showTalk && (
        <div>
          <TalkButton />
        </div>
      )}
      <LiveCaption />
    </section>
  );
}

function TalkButton() {
  const guide = useVoiceGuide();
  const t = useT();
  const listening = guide?.phase === "listening";
  const { level } = useMicLevel(guide?.mic ?? null, Boolean(guide && guide.phase !== "ready"));
  if (!guide) return null;
  const blocked = guide.status === "connecting" || guide.phase === "thinking";
  const interrupt = guide.phase === "speaking";
  return (
    <Button
      data-talk
      aria-pressed={listening}
      size="compact"
      className="touch-none overflow-hidden px-6 select-none"
      disabled={!interrupt && guide.mode === "quiet" && guide.status === "connected"}
      onPointerDown={(event) => {
        if (event.button !== 0 || blocked) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        guide.press(`pointer:${event.pointerId}`);
      }}
      onPointerUp={(event) => guide.release(`pointer:${event.pointerId}`)}
      onPointerCancel={(event) => guide.release(`pointer:${event.pointerId}`)}
      onLostPointerCapture={(event) => guide.release(`pointer:${event.pointerId}`)}
      onClick={(event) => {
        if (event.detail !== 0 || blocked || (!interrupt && guide.mode !== "quiet")) return;
        guide.press("quiet");
        guide.release("quiet");
      }}
    >
      {t(
        interrupt
          ? "voice.interrupt"
          : guide.status === "connecting"
            ? "voice.connecting"
            : guide.mode === "push_to_talk"
              ? "voice.talk"
              : guide.status === "connected"
                ? "voice.quietOn"
                : "voice.startQuiet",
      )}
      {listening ? (
        // Live input level while the button is held, so the visitor sees it hears them.
        <span
          aria-hidden="true"
          data-testid="mic-level"
          className="absolute inset-x-0 bottom-0 h-1 origin-left bg-on-bronze/70 transition-transform motion-quick rtl:origin-right"
          style={{ transform: `scaleX(${Math.max(0.04, level)})` }}
        />
      ) : null}
    </Button>
  );
}

/** Talk (hold), the sound mode, and a typed question with an on-screen keyboard. */
export function VoiceControls({ className }: { className?: string }) {
  const guide = useVoiceGuide();
  const t = useT();
  const [input, setInput] = useState("");
  const [keyboard, setKeyboard] = useState(false);
  const { loud } = useMicLevel(guide?.mic ?? null, Boolean(guide && guide.phase !== "ready"));
  if (!guide) return null;
  const blocked =
    guide.status === "connecting" || guide.phase === "thinking" || guide.phase === "speaking";
  const notice = guide.notice
    ? t(`voice.${guide.notice}`)
    : loud && guide.mode === "push_to_talk"
      ? t("voice.loud")
      : null;
  return (
    // One slim row at the foot of the screen, so the camel keeps the room.
    <section className={cx("flex flex-col items-center gap-1", className)}>
      {notice && (
        <p role="status" className="hairline-s border-bronze ps-3 type-caption text-ink">
          {notice}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-center gap-2">
        {guide.status !== "text" && (
          <>
            <TalkButton />
            <Chip
              size="compact"
              selected={guide.mode === "push_to_talk"}
              onClick={() => guide.selectMode("push_to_talk")}
            >
              {t("voice.souq")}
            </Chip>
            <Chip
              size="compact"
              selected={guide.mode === "quiet"}
              onClick={() => guide.selectMode("quiet")}
            >
              {t("voice.quiet")}
            </Chip>
          </>
        )}
        <form
          className="flex items-center gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void guide.sendText(input).then((sent) => {
              if (sent) setInput("");
            });
          }}
        >
          <label className="sr-only" htmlFor="guide-question">
            {t("voice.type")}
          </label>
          <Input
            id="guide-question"
            dir="auto"
            size="compact"
            className="w-100!"
            type="text"
            placeholder={t("voice.type")}
            autoComplete="off"
            maxLength={1200}
            value={input}
            onChange={(event) => setInput(event.target.value)}
          />
          <Button
            type="submit"
            variant="secondary"
            size="compact"
            disabled={(guide.status === "text" && blocked) || !input.trim()}
          >
            {t("voice.send")}
          </Button>
          <Chip
            size="compact"
            className="whitespace-nowrap"
            selected={keyboard}
            onClick={() => setKeyboard((open) => !open)}
          >
            {t("voice.keyboard")}
          </Chip>
        </form>
      </div>
      {guide.status !== "text" && (
        <p className="type-caption text-ink-muted">
          {guide.mode === "push_to_talk" ? `${t("voice.keys")} ` : ""}
          {t("voice.privacy")}
        </p>
      )}
      {keyboard && (
        <div className="layer-overlay absolute inset-x-0 bottom-0 bg-surface/95 px-16 py-5 hairline-t border-gold shadow-lift animate-rise">
          <TouchKeyboard
            insert={(text) => setInput((value) => (value + text).slice(0, 1200))}
            erase={() => setInput((value) => Array.from(value).slice(0, -1).join(""))}
            close={() => setKeyboard(false)}
          />
        </div>
      )}
    </section>
  );
}
