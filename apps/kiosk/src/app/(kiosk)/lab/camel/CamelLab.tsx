"use client";

import { EMOTIONS, type Emotion } from "@shada/shared";
import {
  Camel,
  CamelRandom,
  TRIGGERS,
  createFakeSpeech,
  seededRandom,
  useAudioLevel,
  type CamelHandle,
} from "@shada/camel";
import { useEffect, useRef, useState, type ReactNode } from "react";

type MouthSource = "slider" | "fake" | "mic";

function Toggle({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className="min-h-12 rounded-full border-2 border-ink px-5 text-[20px] capitalize aria-pressed:bg-ink aria-pressed:text-aged-paper"
    >
      {children}
    </button>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-3">
      <legend className="mb-2 text-[18px] font-semibold uppercase tracking-[0.2em] opacity-70">
        {title}
      </legend>
      <div className="flex flex-wrap gap-3">{children}</div>
    </fieldset>
  );
}

/** Fake speech: a speech-like loudness pattern, sampled every frame. */
function useFakeSpeech(active: boolean): number {
  const [level, setLevel] = useState(0);
  useEffect(() => {
    if (!active) return;
    const speak = createFakeSpeech(seededRandom(7));
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      setLevel(speak(now - start));
      frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      setLevel(0);
    };
  }, [active]);
  return level;
}

/** Live camel with controls for every input of the animation engine. */
export function CamelLab() {
  const camel = useRef<CamelHandle>(null);
  const [random] = useState(() => seededRandom(1));
  const [emotion, setEmotion] = useState<Emotion>("idle");
  const [listening, setListening] = useState(false);
  const [talking, setTalking] = useState(false);
  const [slider, setSlider] = useState(0);
  const [source, setSource] = useState<MouthSource>("slider");
  const [mic, setMic] = useState<MediaStream | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const fake = useFakeSpeech(source === "fake");
  const micLevel = useAudioLevel(source === "mic" ? mic : null);
  const mouthOpen = source === "fake" ? fake : source === "mic" ? micLevel : slider;

  useEffect(() => () => mic?.getTracks().forEach((t) => t.stop()), [mic]);

  async function toggleMic() {
    if (source === "mic") {
      setSource("slider");
      setTalking(false);
      return;
    }
    try {
      const stream = mic ?? (await navigator.mediaDevices.getUserMedia({ audio: true }));
      setMic(stream);
      setMicError(null);
      setSource("mic");
      setTalking(true);
    } catch {
      setMicError("Microphone not available");
    }
  }

  return (
    <CamelRandom.Provider value={random}>
      <section className="grid grid-cols-[minmax(0,1fr)_560px] gap-8">
        <div
          className="relative flex h-[900px] items-end justify-center overflow-hidden bg-aged-paper ring-1 ring-ink/20"
          data-testid="live-camel"
        >
          <Camel
            ref={camel}
            emotion={emotion}
            isListening={listening}
            isTalking={talking}
            mouthOpen={mouthOpen}
            size={860}
          />
        </div>
        <div className="flex flex-col gap-8">
          <Group title="Emotion">
            {EMOTIONS.map((e) => (
              <Toggle key={e} on={emotion === e} onClick={() => setEmotion(e)}>
                {e}
              </Toggle>
            ))}
          </Group>
          <Group title="Triggers">
            {TRIGGERS.map((t) => (
              <Toggle key={t} on={false} onClick={() => camel.current?.[t]()}>
                {t}
              </Toggle>
            ))}
          </Group>
          <Group title="State">
            <Toggle on={listening} onClick={() => setListening((x) => !x)}>
              listening
            </Toggle>
            <Toggle on={talking} onClick={() => setTalking((x) => !x)}>
              talking
            </Toggle>
          </Group>
          <Group title="Mouth">
            <label className="flex w-full items-center gap-4 text-[20px]">
              mouthOpen
              <input
                type="range"
                min={0}
                max={100}
                value={mouthOpen}
                disabled={source !== "slider"}
                onChange={(e) => setSlider(Number(e.target.value))}
                className="flex-1 accent-ink"
              />
              <output className="w-12 text-end tabular-nums">{mouthOpen}</output>
            </label>
            <Toggle
              on={source === "fake"}
              onClick={() => {
                const next = source === "fake" ? "slider" : "fake";
                setSource(next);
                setTalking(next === "fake");
              }}
            >
              fake speech
            </Toggle>
            <Toggle on={source === "mic"} onClick={() => void toggleMic()}>
              mic lip-sync test
            </Toggle>
            {micError ? <p role="alert">{micError}</p> : null}
          </Group>
        </div>
      </section>
    </CamelRandom.Provider>
  );
}
