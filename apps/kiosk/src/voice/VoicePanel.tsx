"use client";

import { useState } from "react";
import { Button, Chip } from "@/components/ui";
import { useT } from "@/i18n/use-t";
import { TouchKeyboard } from "./TouchKeyboard";
import { useVoiceGuide } from "./VoiceGuide";

export function VoiceCaptions({ compact = false }: { compact?: boolean }) {
  const guide = useVoiceGuide();
  const t = useT();
  if (!guide) return null;
  const visible = guide.exchanges.filter((turn) => turn.heard || turn.saying);
  if (!visible.length && guide.phase !== "thinking") return null;
  return (
    <section className="flex flex-col gap-4" aria-live="polite" aria-relevant="additions text">
      {(compact ? visible.slice(-1) : visible).map((turn) => (
        <article key={turn.id} className="border-b border-faded-ink/30 pb-4">
          {turn.heard ? (
            <p className="text-lead text-faded-ink">
              {t("voice.heard")} <bdi>{turn.heard}</bdi>
            </p>
          ) : null}
          {turn.saying ? (
            <p className="font-headline text-h2 font-bold">
              <span className="sr-only">{t("voice.saying")} </span>
              <bdi>{turn.saying}</bdi>
            </p>
          ) : null}
        </article>
      ))}
      {guide.phase === "thinking" ? <p className="text-lead">{t("voice.thinking")}</p> : null}
    </section>
  );
}

export function VoiceControls() {
  const guide = useVoiceGuide();
  const t = useT();
  const [input, setInput] = useState("");
  const [keyboard, setKeyboard] = useState(false);
  if (!guide) return null;
  const blocked =
    guide.status === "connecting" || guide.phase === "thinking" || guide.phase === "speaking";
  return (
    <section className="flex flex-col gap-5">
      {guide.notice && (
        <p role="status" className="border-s-4 border-ink bg-dune-sand/50 px-4 py-2 text-body">
          {t(`voice.${guide.notice}`)}
        </p>
      )}
      {guide.status !== "text" && (
        <>
          <div className="flex flex-wrap items-center gap-4">
            <Button
              type="button"
              data-talk
              aria-pressed={guide.phase === "listening"}
              className="min-h-20 touch-none select-none"
              disabled={guide.mode === "quiet" && guide.status === "connected"}
              onPointerDown={(event) => {
                if (event.button !== 0 || blocked) return;
                event.currentTarget.setPointerCapture(event.pointerId);
                guide.press(`pointer:${event.pointerId}`);
              }}
              onPointerUp={(event) => guide.release(`pointer:${event.pointerId}`)}
              onPointerCancel={(event) => guide.release(`pointer:${event.pointerId}`)}
              onLostPointerCapture={(event) => guide.release(`pointer:${event.pointerId}`)}
              onClick={(event) => {
                if (event.detail !== 0 || blocked || guide.mode !== "quiet") return;
                guide.press("quiet");
                guide.release("quiet");
              }}
            >
              {t(
                guide.status === "connecting"
                  ? "voice.connecting"
                  : guide.mode === "push_to_talk"
                    ? "voice.talk"
                    : guide.status === "connected"
                      ? "voice.quietOn"
                      : "voice.startQuiet",
              )}
            </Button>
            <Chip
              selected={guide.mode === "push_to_talk"}
              onClick={() => guide.selectMode("push_to_talk")}
            >
              {t("voice.souq")}
            </Chip>
            <Chip selected={guide.mode === "quiet"} onClick={() => guide.selectMode("quiet")}>
              {t("voice.quiet")}
            </Chip>
          </div>
          {guide.mode === "push_to_talk" && (
            <p className="text-body text-faded-ink">{t("voice.keys")}</p>
          )}
          <p className="text-body text-faded-ink">{t("voice.privacy")}</p>
        </>
      )}
      <form
        className="flex gap-4"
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
        <input
          id="guide-question"
          dir="auto"
          className="min-h-touch min-w-0 flex-1 border-2 border-ink bg-aged-paper px-4 text-body"
          type="text"
          placeholder={t("voice.type")}
          autoComplete="off"
          maxLength={1200}
          value={input}
          onChange={(event) => setInput(event.target.value)}
        />
        <Button type="submit" variant="secondary" disabled={blocked || !input.trim()}>
          {t("voice.send")}
        </Button>
        <Chip selected={keyboard} onClick={() => setKeyboard((open) => !open)}>
          {t("voice.keyboard")}
        </Chip>
      </form>
      {keyboard && (
        <TouchKeyboard
          insert={(text) => setInput((value) => (value + text).slice(0, 1200))}
          erase={() => setInput((value) => Array.from(value).slice(0, -1).join(""))}
        />
      )}
    </section>
  );
}
