"use client";

import { EMOTIONS, type Emotion } from "@shada/shared";
import {
  CamelRandom,
  ThreeCamelEngine,
  TRIGGERS,
  createFakeSpeech,
  seededRandom,
  useAudioLevel,
  type CamelHandle,
  type CamelProps,
} from "@shada/camel";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";

type MouthSource = "slider" | "fake" | "mic";

const noSubscribe = () => () => {};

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
      className="min-h-6 rounded-round hairline border-ink px-2.5 type-body capitalize aria-pressed:bg-ink aria-pressed:text-on-bronze"
    >
      {children}
    </button>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex flex-col gap-1.5">
      <legend className="mb-1 type-label text-ink-muted">{title}</legend>
      <div className="flex flex-wrap gap-1.5">{children}</div>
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

function Stage({ children }: { children: ReactNode }) {
  return (
    <div
      className="relative flex h-150 items-end justify-center overflow-hidden bg-surface hairline border-line"
      data-testid="three-camel"
    >
      {children}
    </div>
  );
}

/** The 3D camel with every control the kiosk can send it. */
export function CamelLab() {
  const three = useRef<CamelHandle>(null);
  const [random] = useState(() => seededRandom(1));
  const [emotion, setEmotion] = useState<Emotion>("idle");
  const [listening, setListening] = useState(false);
  const [talking, setTalking] = useState(false);
  const [slider, setSlider] = useState(0);
  // Where the visitor stands (camera presence), -1 to 1; null is straight ahead.
  const [look, setLook] = useState<{ x: number; y: number } | null>(null);
  const [source, setSource] = useState<MouthSource>("slider");
  const [mic, setMic] = useState<MediaStream | null>(null);
  const [micError, setMicError] = useState<string | null>(null);
  const fake = useFakeSpeech(source === "fake");
  const micLevel = useAudioLevel(source === "mic" ? mic : null);
  const mouthOpen = source === "fake" ? fake : source === "mic" ? micLevel : slider;
  // ?slow=8 runs the camel's clock 8x slower, for frame-by-frame review captures.
  const query = useSyncExternalStore(
    noSubscribe,
    () => window.location.search,
    () => "",
  );
  const params = new URLSearchParams(query);
  const slow = Number(params.get("slow")) || 1;

  const camelProps: CamelProps = {
    emotion,
    isListening: listening,
    isTalking: talking,
    mouthOpen,
    lookAt: look ?? undefined,
    size: 720,
  };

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
      <section className="flex flex-col gap-4">
        <Stage>
          <ThreeCamelEngine ref={three} {...camelProps} size="100%" timeScale={slow} />
        </Stage>
        <div className="grid grid-cols-2 gap-4">
          <Group title="Emotion">
            {EMOTIONS.map((e) => (
              <Toggle key={e} on={emotion === e} onClick={() => setEmotion(e)}>
                {e}
              </Toggle>
            ))}
          </Group>
          <Group title="Triggers">
            {TRIGGERS.map((t) => (
              <Toggle
                key={t}
                on={false}
                onClick={() => {
                  three.current?.[t]();
                }}
              >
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
            <label className="flex w-full items-center gap-2 type-body">
              mouthOpen
              <input
                type="range"
                min={0}
                max={100}
                value={mouthOpen}
                disabled={source !== "slider"}
                onChange={(e) => setSlider(Number(e.target.value))}
                className="flex-1 accent-bronze"
              />
              <output className="w-6 text-end lining-nums">{mouthOpen}</output>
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
          <Group title="Look at (camera presence)">
            {(["x", "y"] as const).map((axis) => (
              <label key={axis} className="flex w-full items-center gap-2 type-body">
                {axis === "x" ? "left ↔ right" : "down ↔ up"}
                <input
                  type="range"
                  min={-1}
                  max={1}
                  step={0.05}
                  value={look?.[axis] ?? 0}
                  onChange={(e) => setLook({ x: 0, y: 0, ...look, [axis]: Number(e.target.value) })}
                  className="flex-1 accent-bronze"
                  aria-label={"look " + axis}
                />
                <output className="w-10 text-end lining-nums">{look?.[axis] ?? "–"}</output>
              </label>
            ))}
            <Toggle on={look === null} onClick={() => setLook(null)}>
              ahead
            </Toggle>
          </Group>
        </div>
      </section>
    </CamelRandom.Provider>
  );
}
